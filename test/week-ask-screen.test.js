/* OVERHUMAN — the week across sports as a person meets it (ui/week-ask.js, ui/day-card.js, ui/screen-strategy.js;
   coordinator's list of 28 Dec: "a test for the coach text, the F4 badge and the start added later").

   1. The start added later. Monday 7 December 2026. A ride plan to Sunday 25 April 2027 is made first: its long ride of
      the week of 22 March stands on Sunday 28 March. Then a half marathon on 28 March gets its plan. By the rule
      (domain/one-week.js wkoClash) the ride plan is asked about that start, and the page of the RUN plan shows that
      question too, because that is where the person is when the start is added. "Move apart" counts the ride plan again:
      no long or hard ride on 27 or 28 March; Undo puts the long ride back; "Keep as planned" is kept over a reload.
   2. The badge of the day on Food > Strategy (check 2, F4). Saturday 19 December, no gym program, a long ride of 3 hours in
      the calendar: food feeds the day as a workout day, so the badge under the chart says a workout day, not rest.
   3. The gym before a start. Thursday 17 December, a Lower / Upper program with Upper done on Monday and a 10 km start on
      Friday: the day card is the day of rest with one line that says why; with the start on Saturday it offers Lower with
      the line about the legs.
     node test/week-ask-screen.test.js                                                                          */
const {boot,must}=require('./probe.js'), S=require('./start-plan-seed.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const PAGE={viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:'Europe/Oslo'};
/* a person of 80 kg with sixty days of weigh-ins and nothing else */
/* what waits for the owner's yes is switched off in the app (WKO_ON, domain/one-week.js): on here, and again after a reload */
const ON="Object.keys(WKO_ON).forEach(function(k){WKO_ON[k]=true});";
const WHO=ON+"ST.activities=ST.activities||[];ST.sessions=ST.sessions||[];ST.profile.sex='m';ST.profile.height=178;ST.profile.born=1990;ST.profile.bday='1990-05-01';ST.profile.bw=[];for(let i=60;i>=1;i--)ST.profile.bw.push({date:addDays(today(),-i),kg:80});";
(async()=>{
  let P=await boot({lang:'en',seed:'lifter',clock:'2026-12-07T09:00:00+01:00',page:PAGE});
  if(!P){console.log('FAIL playwright is not installed');process.exit(1)}
  let pg=P.page;const errs=[];
  const ev=(f,a)=>pg.evaluate(f,a), wait=()=>P.settled();
  const run=async js=>{await ev(j=>{(0,eval)(j);render()},ON+js);await wait()};
  const tap=async sel=>{must(await pg.$(sel),'nothing at '+sel);await P.tap(sel);await wait()};
  const text=sel=>ev(s=>{const e=document.querySelector(s);return e?e.innerText.replace(/\s+/g,' ').trim():null},sel);
  pg.on('pageerror',e=>errs.push(e.message));

  /* what the ride plan holds on 27 and 28 March 2027 */
  const ride=()=>ev(()=>{const p=stpOn('bike'), o=[];p.weeks.forEach(w=>w.slots.forEach(s=>{const d=addDays(w.from,s.d);if(d==='2027-03-27'||d==='2027-03-28')o.push(d.slice(8)+' '+(s.k==='long'?'long':s.k!=='easy'||s.hard>0?'hard':'easy'))}));return o});
  const two=S.FILL+';'+S.ZERO+"stpMake({sport:'bike',km:100,date:addDays(weekStart(today()),139),days:[2,5,6],size:'easy',name:''});"+S.RUN+"NAV=[];splanOpen('run')";
  await t('a start added after the ride plan: the run plan\'s page shows the question of the ride plan, with the day',async()=>{
    await run(two);
    must((await ride()).indexOf('28 long')>=0,'ASSUMPTION BROKEN: the ride plan has no long ride on 28 March: '+await ride());
    is(await text('#spl_other'),'A start in another sport Your Bike plan has a long or hard workout on Sunday 28 Mar, the day of this start, or the day before. The coming weeks can be counted again with them on different days. The size of a week stays. Keep as planned Move apart');
  });
  await t('"Move apart" counts the ride plan again: nothing long or hard on the day of the start or the day before; Undo puts it back',async()=>{
    await tap('#spl_other [onclick*="\'go\'"]');
    is((await ride()).filter(x=>!/easy/.test(x)),[],'long or hard rides left on 27 and 28 March');is(await text('#spl_other'),null,'still asked');
    await P.tap('#island .iact');await wait();ok((await ride()).indexOf('28 long')>=0,'Undo did not put the long ride back: '+await ride());ok(await text('#spl_other'),'the question did not come back');
  });
  await t('"Keep as planned" leaves the ride as it is and is not asked again after a reload',async()=>{
    await tap('#spl_other [onclick*="\'leave\'"]');is(await text('#spl_other'),null);ok((await ride()).indexOf('28 long')>=0,'the ride moved');
    await ev(()=>save());await pg.waitForTimeout(900);await pg.reload();await pg.waitForFunction(()=>typeof stpOn==='function'&&typeof ST==='object'&&!!stpOn('run'));await run("NAV=[];splanOpen('run')");
    is(await text('#spl_other'),null,'asked again after the reload');
  });
  await P.close();

  P=await boot({lang:'en',seed:'none',clock:'2026-12-19T08:00:00+01:00',page:PAGE,state:WHO+"startPhase({kind:'maintain'});for(let w=1;w<=8;w++)ST.activities.push({id:'sat'+w,type:'bike',date:addDays(today(),-7*w),dist:75,dur:180,hr:140,source:'manual'});ST.activities.sort((a,b)=>a.date<b.date?1:-1);calPut({date:today(),sport:'bike',kind:'long',dur:180,name:''});save();"});
  pg=P.page;pg.on('pageerror',e=>errs.push(e.message));
  await t('Food > Strategy on the day of a long ride with no gym: the badge of the day says a workout day',async()=>{
    await run("TAB='food';NAV=[{screen:'strategy',params:{}}]");
    const f=await ev(()=>{const ws=weekStart(today()), d=today(), b=document.querySelector('.pgkind');return{gym:!!weekTrainPlan(ws)[d],kind:dayKindOf(d),flat:dayTargets(d).kind==='flat',badge:b?b.className:null}});
    must(!f.gym&&!f.flat&&f.kind!=='rest','ASSUMPTION BROKEN: not a day of a long ride without gym, fed by its kind: '+JSON.stringify(f));
    is(f.badge,'pgkind t','the badge');
  });
  await P.close();

  const LU="(function(){const mk=(name,ids)=>({name,slots:ids.map(exId=>({exId,sets:4,repLow:6,repHigh:10}))});const m=newMeso({name:'LU',weeks:5,start:'2026-12-14',goal:'maintain',startRIR:3,endRIR:0,kind:'rp',days:[mk('Lower',['s_back_squat','s_romanian_deadlift','s_standing_calf_raise']),mk('Upper',['s_bench_press','s_barbell_row','s_overhead_press'])]});ST.mesos=[m];activateMeso(m);ST.sessions.push({id:'u1',mesoId:m.id,week:1,dayIdx:1,date:'2026-12-14',dayName:'Upper',durationMin:60,entries:[{exId:'s_bench_press',sets:[0,1,2,3].map(()=>({done:true,w:60,reps:8,rir:2}))}]});})();";
  const gym=async n=>{P=await boot({lang:'en',seed:'none',clock:'2026-12-17T09:00:00+01:00',page:PAGE,state:WHO+LU+"calPut({date:addDays(today(),"+n+"),sport:'run',kind:'race',dist:10,name:''});save();"});pg=P.page;pg.on('pageerror',e=>errs.push(e.message));await run("TAB='train';NAV=[]")};
  await t('a start tomorrow and only Lower left: the gym\'s card is the day of rest and says why',async()=>{
    await gym(1);must(await pg.$('.hero.dy'),'ASSUMPTION BROKEN: no gym day card on Sport');
    ok(await pg.$('.hero.dy.rest'),'the card is not the day of rest: '+await text('.hero.dy'));ok(!(await pg.$('.hero.dy .wkstart')),'a Start button stands on the card');
    is(await text('#restrace'),'Your start (Run) is tomorrow: no leg work for the gym, and every workout left this week has legs.');
    await P.close();
  });
  await t('a start in two days: Lower is offered, with the line about the legs',async()=>{
    await gym(2);ok(await pg.$('.hero.dy .wkstart'),'no Start button: '+await text('.hero.dy'));is(await text('#restrace'),null);
    const a=await text('#legsahead');ok(a&&/^Your start \(Run\) is /.test(a)&&/Leg work today will be felt there/.test(a),'the line about the legs: '+a);
    await P.close();
  });
  is(errs,[],'page errors');
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL crashed: '+e.message);console.log('\n'+pass+' passed, 1 failed');process.exit(1)});
