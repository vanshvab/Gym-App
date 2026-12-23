/* The home-screen "start" shortcut opens the day the app recommends, not merely the first one left.

   Found on 23 Dec (audit of the plan's «Готовність і легший день»): with the legs tired from yesterday's run the
   Sport card said Upper Light, and ?open=start opened Lower Heavy.

   Fixture and figures as in test/brain-day-card.test.js: D1 done two days ago, a run yesterday 18:40, 78 min, 14 km,
   effort 7 = Load 130, over 100 on a run -> the legs rest 48 h (S43), so of Lower Heavy and Upper Light the second.
   Without the run nothing is tired and the next in order, Lower Heavy, is right.

     node test/start-shortcut-day.test.js                                                 */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
const SIGN="CL().token='t';CL().user={handle:'anna',name:'Anna'};";
const RUN=`ST.activities=(ST.activities||[]).concat([{id:'a_run1',type:'run',date:addDays(today(),-1),t:'18:40',dur:78,dist:14,rpe:7,source:'manual'}]);`;
const D1=`(function(){const m=ST.mesos.find(x=>x.active);beginDay(m,0,4);ST.draft.date=addDays(today(),-2);ST.draft.started=new Date(addDays(today(),-2)+'T06:30:00').getTime();
ST.draft.entries.forEach(en=>en.sets.forEach(s=>{s.w=s.w||40;s.reps=10;s.rir=2;s.done=true}));commitSession(ST.draft,{now:new Date(addDays(today(),-2)+'T07:30:00').getTime()});ST.draft=null;NAV=[];})();`;
(async()=>{
  for(const [what,state,day] of [['legs tired from a run',RUN+D1,2],['nothing tired',D1,1]]){
    const a=await boot({lang:'en',seed:'lifter',clock:'2026-12-21T09:30:00',state:SIGN+state});
    if(!a){console.log('SKIP: playwright is not installed here');console.log('0 passed, 0 failed');process.exit(0)}
    must(await a.value("(function(){const m=ST.mesos.find(x=>x.active);return mesoWeek(m)===4&&dayDone(m,4,0)&&!ST.draft})()"),'week 4 with its first day done');
    await a.value("(openTarget('start'),1)");
    is(await a.value("ST.draft&&ST.draft.dayIdx"),day,what+': the shortcut starts day '+(day+1));
    await a.browser.close();
  }
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+(e&&e.stack||e));console.log(pass+' passed, '+(fail+1)+' failed');process.exit(1)});
