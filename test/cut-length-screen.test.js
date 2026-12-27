/* OVERHUMAN — the length of a cut on the screens (Ivan, 27 Dec: «12 тижнів це максимум по сушці», «цей тиждень не вийшов,
   ми можемо продовжити ще плюс 1 тиждень»). The counting itself is in test/cut-length.test.js; here is what is seen and
   tapped: the card of a week that was no cut, the stepper that stops at 12, the locked first days of a new cut.
   A man of 84 kg on every one of the last 120 days, a measured burn of 2 600 kcal, 2 900 kcal logged a day last week.
   Without Playwright it says so and exits 0. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const MAN="ST.profile.born=1990;ST.profile.bday='1990-01-01';ST.profile.height=181;ST.profile.sex='m';ST.food.log=[];ST.food.phases=[];"+
  "ST.profile.bw=[];for(let i=0;i<120;i++)ST.profile.bw.push({date:addDays(today(),-i),kg:84});ST.profile.goal='cut';ST.food.goals={kcal:2150,p:185,c:200,f:60};";
const phase=(days,weeks)=>"ST.food.phase=Object.assign(dietNewPhase('cut',{id:'c1',preset:'rec',start:addDays(today(),-"+days+"),weeks:"+weeks+"}),{fresh:false,at:5});";
const OVER="ST.food.plan={tdee:2600,n:3,date:addDays(today(),-10),held:0,kcal:2150,floor:null};ST.food.checkins=[{date:addDays(today(),-42),kcal:2150,p:185,c:200,f:60,tdee:2600,why:'first'}];"+
  "for(let i=1;i<=7;i++)ST.food.log.push({id:'l'+i,date:addDays(today(),-i),name:'meal',g:100,per:{kcal:2900,p:150,c:300,f:110}});";
(async function(){
  const p=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-26T12:00:00',state:MAN+phase(42,8)+OVER});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const run=(f,a)=>p.page.evaluate(f,a), wait=()=>p.page.waitForTimeout(250);
  const home=async()=>{await run("closeSheet();NAV=[];TAB='food';render()");await wait()};
  await home();
  const card=await run(()=>(document.querySelector('#cutweek')||{}).innerText||'');
  await p.page.click('#cutweek .btn.primary');await wait();
  const added=await run(()=>({weeks:curPhase().weeks,card:!!document.querySelector('#cutweek')}));
  /* the stepper of the running cut, six weeks in with one that did not count: up to 13 by the calendar */
  await run("phaseSheet()");await wait();
  for(let i=0;i<20;i++){const b=await p.page.$('#ph_dur button:last-child:not([disabled])');if(!b)break;await b.click();await p.page.waitForTimeout(30)}
  const most=await run(()=>PH.weeks);
  /* the aggressive pace after five counted weeks still fits a week; after seven it does not */
  await run(MAN+phase(49,8)+"ST.food.plan=null;ST.food.checkins=[];PH=null;NAV=[];phaseSheet();phasePick('fast')");await wait();
  const fast=await run(()=>PH.preset);
  /* over the limit, told more than a week ago: maintenance, and a new cut from two weeks on */
  await run(MAN+phase(84,12)+"ST.food.plan=null;ST.food.checkins=[];ST.food.cutSoon='c1;'+addDays(today(),-8);PH=null;save();resumeDay()");await wait();await home();
  const rest=await run(()=>({kind:curPhase().kind,card:(document.querySelector('#cutrest')||{}).innerText||''}));
  await run("phaseSheet();phaseKind('cut')");await wait();
  const again=await run(()=>({start:PH.start,min:phaseStartRange('cut').min,said:!!document.querySelector('#ph_wait')}));
  await home();await run("goalConfirm('cut')");await wait();
  await p.page.click('#scrim .btn.primary');await wait();
  const planned=await run(()=>({kind:curPhase().kind,next:curPhase().next&&[curPhase().next.kind,curPhase().next.start]}));
  /* the food wizard run through again, eleven weeks into a cut */
  await run(MAN+phase(77,12)+"ST.food.plan=null;ST.food.checkins=[];ST.food.cutSoon='';wizStart();wizApply()");await p.page.waitForTimeout(1200);
  const wiz=await run(()=>({kind:curPhase().kind,days:dayGap(curPhase().start,today()),weeks:Math.round(cutRun().weeks)}));
  /* a year plan made before the limit asks for a cut in the rest: it is not asked while the rest lasts */
  const year=await run(MAN+phase(90,12)+"ST.food.cutSoon='c1;'+addDays(today(),-8);phaseDue();ST.food.year={at:1,st:'on',from:addDays(today(),-90),w:84,list:[{id:'a',kind:'cut',by:'n',goal:null,weeks:16,preset:'rec',a:addDays(today(),-90),b:addDays(today(),22),w0:84,w1:77,mid:null,lim:false,ans:''}]};[curPhase().kind,yearDue()]");
  const clean=p.clean(), errs=p.errors;await p.close();

  t('last week was no cut: the card says so with the numbers',()=>{ok(/2,900 kcal/.test(card)&&/2,600/.test(card)&&/750 kcal/.test(card),card)});
  t('"Add a week" makes 8 weeks 9, and the card is gone',()=>is(added,{weeks:9,card:false}));
  t('the stepper stops at 12 counted weeks: 13 with the one that did not count',()=>is(most,13));
  t('seven weeks in, the aggressive pace is not taken',()=>is(fast,'rec'));
  t('at the limit it is maintenance, and the card names the day of the next cut',()=>{is(rest.kind,'maintain');ok(/9 January/.test(rest.card)||/January 9/.test(rest.card),rest.card)});
  t('the phase screen starts the next cut two weeks on and says why',()=>is(again,{start:'2027-01-09',min:'2027-01-09',said:true}));
  t('a change of goal to a cut is planned for that day, and nothing changes today',()=>is(planned,{kind:'maintain',next:['cut','2027-01-09']}));
  t('the food wizard run again with the same answers does not start the 12 weeks over',()=>is(wiz,{kind:'cut',days:77,weeks:11}));
  t('a 16-week cut in an old year plan is not asked for during the rest',()=>is(year,['maintain',null]));
  t('no page errors',()=>ok(clean,errs.join(' | ')));
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
