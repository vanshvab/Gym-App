/* OVERHUMAN — the days of a plan dragged into a new order; the next day marked

   What was asked: days of a plan reordered by dragging, the next day lit up
   in the day list. Reordering must not lose what is done: a logged session
   belongs to its DAY, not to a position, so after a move the same days are
   still done this week.

   Scenario on the real 6-day library program (programs.js P_PPL6), through
   the running app: D1 and D5 trained in week 1 → in the plan editor, Pull B
   (D5) dragged to the top → it is D1 now and still done, Push A (now D2)
   still done, the rest open; kept after a reload. The day list marks exactly
   one open day "Next" — the one the home screen recommends.

     node test/plan-days.test.js                                          */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

const TRAIN=d=>"(function(){const m=ST.mesos.find(x=>x.active);beginDay(m,"+d+",1);"+
  "ST.draft.entries.forEach(en=>en.sets.forEach(s=>{s.w=s.w||40;s.reps=10;s.rir=2;s.done=true}));commitSession(ST.draft,{now:Date.now()});save();return 1})()";
const STATE="(function(){const m=ST.mesos.find(x=>x.active);return{names:m.days.map(d=>d.name),done:m.days.map((d,i)=>dayDone(m,1,i)),w:mesoWeek(m)}})()";

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'none',state:"activateMeso(programMeso('ppl6',null,6));"});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;
    await a.value(TRAIN(0));await a.value(TRAIN(4));
    const before=await a.value(STATE);
    must(JSON.stringify(before.done)==='[true,false,false,false,true,false]','D1 and D5 should be the done days, got '+JSON.stringify(before.done));

    /* The editor's day menu → Order of the days → drag D5 to the top. */
    const id=await a.value("ST.mesos.find(x=>x.active).id");
    await a.screen("NAV=[{screen:'mesoEdit',params:{id:'"+id+"'}}]",'.peslots');
    await p.evaluate(()=>peDayMenu(0));await p.waitForTimeout(120);
    await p.click('#pedayorder');await p.waitForTimeout(120);
    is(await a.value("document.querySelectorAll('#scrim [data-sortrow]').length"),6,lang+': the order sheet lists the six days to drag');
    await a.value("(peDayOrderMove(null,4,0),1)");             // what the drag calls on drop
    const want={names:[before.names[4]].concat(before.names.slice(0,4),before.names.slice(5)),done:[true,true,false,false,false,false],w:1};
    is(await a.value(STATE),want,lang+': Pull B is D1 now, and both trained days are still done in week 1');
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    is(await a.value(STATE),want,lang+': the new order and the done days hold after a reload');

    /* The day list marks the recommended day, and only it. */
    await a.screen("TAB='train';NAV=[]",'.daycard');
    is(await a.value("[...document.querySelectorAll('.daycard.next')].map(b=>+b.dataset.day)"),
       await a.value("[weekRecDay(ST.mesos.find(x=>x.active),1).day]"),lang+': exactly one day is marked Next — the recommended one');

    is(a.clean(),true,lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
