/* Back after time off: the app asks how to come back, and does not read the first weaker sessions as a verdict.

   Ivan, 23 Dec: «Питати про повернення. Коли після довгої перерви починаєш тренування, показувати вікно… Перші
   тренування після 10 і більше днів паузи не рахувати як перевтому, застій чи втрату сили» — «застосовуй
   рекомендації». Before: after 31 days off Start opened week 4 at RIR 0 with a heavier row; two weaker sessions after
   24 days became the chest's MRV; a bench 17 days off read as "strength is dropping".

   Expected values, worked out from his words and by hand:
     - the return question, from every Start, once per break: over 10 days repeat the week, over 14 a new block; carrying
       on starts the day that was tapped; closed without an answer, nothing starts;
     - Somebody who trained off the plan meanwhile had no break;
     - a day is "back" from the first session after 10+ days without one to 14 days later, both ends included;
     - 100 × 8 at 2 in reserve, then 100 × 7 at none: with 7 days between, a drop twice is the limit, as before; with 24
       days between, no limit, no strike;
     - bench 100, 102.5, 105 × 8, then 92.5, 95, 97.5: weekly, a loss (−7.1 %: 97.5/105); after 17 days off, nothing to say.
   Through the running app, with a real reload. If Playwright is missing it says so and exits 0. */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
const IDS="[...document.querySelectorAll('#returnrestart,#pauserepeat,#pausego')].map(e=>e.id)";
const D3="ST.draft?[ST.draft.week,ST.draft.dayIdx]:null";

async function start(lang,days,extra){
  const a=await boot({lang,seed:'lifter',clock:'2026-12-21T09:30:00'});
  if(!a){console.log('SKIP: playwright is not installed here');console.log('0 passed, 0 failed');process.exit(0)}
  must(await a.value("(function(){const m=ST.mesos.find(x=>x.active);return mesoWeek(m)===4&&planPauseDays(m)<10&&!m.plain})()"),'week 4 of a block, trained lately');
  await a.page.clock.setFixedTime(new Date(Date.parse('2026-12-21T09:30:00')+days*864e5));
  await a.value("(function(){"+(extra||'')+";TAB='train';NAV=[];render();return 1})()");
  await a.value("(function(){const m=ST.mesos.find(x=>x.active);startDay(m.id,1,mesoWeek(m));return 1})()");
  return a;
}
const HELP=`const SS=(m,w,date,W,R,rir)=>{const e=m.days[0].slots.map(sl=>({exId:sl.exId,sets:Array.from({length:4},()=>({w:W,reps:R,rir:rir,done:true,warm:false,fail:false}))}));
  const s={id:uid(),date:date,started:0,mesoId:m.id,week:w,dayIdx:0,entries:e,fb:{}};ST.sessions.push(s);return s};
  ST.sessions=[];ST.mesos=[];const m=newMeso({name:'B',weeks:6,goal:'gain',startRIR:3,endRIR:0,days:[{name:'A',slots:[{exId:'s_bench_press',sets:4,lo:6,hi:12}]}]});ST.mesos.push(m);activateMeso(m);const T=today();`;

(async()=>{
  for(const lang of ['uk','en']){
    let a=await start(lang,31);
    is([await a.value(IDS),await a.value(D3)],[['returnrestart','pauserepeat','pausego'],null],lang+': 31 days later Start asks first, a new block leading');
    await a.value("(closeSheet(),1)");
    is(await a.value(D3),null,lang+': closed without an answer, nothing starts');
    await a.value("(function(){const m=ST.mesos.find(x=>x.active);startDay(m.id,1,mesoWeek(m));return 1})()");
    await a.page.click('#pausego');await a.page.waitForTimeout(150);
    is(await a.value(D3),[4,1],lang+': carrying on starts the very day that was tapped');
    await a.value("(ST.draft=null,save(),1)");await a.page.reload({waitUntil:'load'});await a.page.waitForTimeout(700);
    await a.value("(function(){const m=ST.mesos.find(x=>x.active);startDay(m.id,1,mesoWeek(m));return 1})()");
    is([await a.value(IDS),await a.value(D3)],[[],[4,1]],lang+': answered once, it is not asked again after a reload');
    await a.close();

    a=await start(lang,31);await a.page.click('#returnrestart');await a.page.waitForTimeout(200);
    is(await a.value("(function(){const m=ST.mesos.find(x=>x.active);return[mesoWeek(m),ST.draft,!!planBackDue(m)]})()"),[1,null,false],lang+': a new block stands at week 1 and asks nothing more');
    await a.close();
  }
  let a=await start('en',9);                                  // the fixture was trained three days before: 12 in all
  is(await a.value(IDS),['pauserepeat','pausego'],'12 days: repeat the week or carry on');
  await a.page.click('#pauserepeat');await a.page.waitForTimeout(200);
  is(await a.value("(function(){const m=ST.mesos.find(x=>x.active);return[m.weeks,!!planBackDue(m)]})()"),[5,false],'repeated once, the block one week longer, and Start asks no more');
  await a.close();
  a=await start('en',5);is([await a.value(IDS),await a.value(D3)],[[],[4,1]],'8 days: Start simply starts');await a.close();
  a=await start('en',31,"for(let i=1;i<9;i++)ST.sessions.push({id:uid(),date:addDays(today(),-i*4),started:0,mesoId:null,week:0,entries:[]})");
  is([await a.value(IDS),await a.value(D3)],[[],[4,1]],'trained off the plan all along: no break, no question');

  /* the rule itself */
  is(await a.value(`(function(){${HELP}SS(m,1,addDays(T,-60),100,8,2);SS(m,2,addDays(T,-50),100,8,2);SS(m,2,addDays(T,-41),100,8,2);
    return[-60,-51,-50,-41,-36,-35].map(d=>afterBreak(addDays(T,d)))})()`),[false,false,true,true,true,false],'10 days off count and 9 do not; 14 days from the first one back, both ends included');
  const limit=gap=>`(function(){${HELP}const back=addDays(T,-10);
    for(let w=1;w<=3;w++)applyFeedback(m,SS(m,w,addDays(back,-${gap}-(3-w)*7),100,8,2));
    const r=[[100,7],[100,6]].map((x,i)=>applyFeedback(m,SS(m,4+i,addDays(back,i*7),x[0],x[1],0)).find(q=>q.k==='chest').why);
    return[r,m.mus.chest.strikes||0,m.mus.chest.mrv||0,lrnBlockObs(m,'chest').obs.filter(o=>o.kind==='break').length]})()`;
  const near=await a.value(limit(7)), far=await a.value(limit(24));
  is([near[0],near[2]>0,near[3]],[['drop','mrv'],true,1],'without a break two drops in a row are still the limit');
  is(far,[['back','back'],0,0,0],'after 24 days off they are the days off: no strike, no limit, nothing learned');
  is(await a.value(`(function(){${HELP}SS(m,1,addDays(T,-30),100,8,2);SS(m,2,addDays(T,-6),100,7,0);m.mus={chest:{mrv:9,mrvWeek:2}};return lrnBlockObs(m,'chest').obs.filter(o=>o.kind==='break').length})()`),0,
    'a limit stored that way before this change is no longer evidence');
  const bench=gap=>`(function(){${HELP}m.plain=true;[100,102.5,105].forEach((w,i)=>SS(m,i+1,addDays(T,-(14+${gap}+14-i*7)),w,8,2));
    [92.5,95,97.5].forEach((w,i)=>SS(m,i+4,addDays(T,-(14-i*7)),w,8,2));const r=liftTrend('s_bench_press');return r&&[r.state,Math.round(r.d*10)/10]})()`;
  is(await a.value(bench(7)),['down',-7.1],'weekly, a bench 7.1 % lower is a loss');
  is(await a.value(bench(17)),null,'after 17 days off it is not read as one');
  is(await a.value("typeof t('fbk.wBack')==='string'&&!!FBWHY.back"),true,'and the finish says why nothing changes');
  await a.close();
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+(e&&e.stack||e));console.log(pass+' passed, '+(fail+1)+' failed');process.exit(1)});
