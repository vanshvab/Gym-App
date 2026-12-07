/* OVERHUMAN — the workout's title in the reader's language; "− Set" with a minus

   What the translations chat saw: in Ukrainian the logger's header still read
   "D1 · Upper Heavy · W4" — the Latin D and W were stored with the day's name
   when the workout began — and the remove-a-set button was reported with a
   hyphen. Now the title is built from its parts through a key, the stored
   dayName left as it was for the history, and the button's label is a key
   that starts with U+2212.

   Through the running app on the shared lifter fixture (plan Upper/Lower, day
   1 "Upper Heavy", week 4 — the fixture's own names, which are the lifter's
   and are not translated):
     uk  header "Д1 · Upper Heavy · Т4", no Latin D1/W4, button "− Сет"
     en  header "D1 · Upper Heavy · W4", button "− Set"
   and the deload week reads "… · Розвантаження" / "… · Deload".

     node test/logger-title.test.js                                       */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'lifter'});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    must(await a.value("(function(){const m=ST.mesos.find(x=>x.active);return m.days[0].name+'|'+mesoWeek(m)})()")==='Upper Heavy|4','the lifter fixture should be on day 1 "Upper Heavy", week 4');
    await a.screen("NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,4)",'.logbar');
    const sub=await a.value("document.getElementById('barSub').textContent");
    is(sub,lang==='uk'?'Д1 · Upper Heavy · Т4':'D1 · Upper Heavy · W4',lang+': the header names day, plan day and week in the language');
    if(lang==='uk')is(/\b[DW]\d/.test(sub),false,'uk: no Latin D1 or W4 left in the header');
    const btn=await a.value("(function(){const b=[...document.querySelectorAll('.exblock button')].find(x=>/dropSet/.test(x.getAttribute('onclick')||''));return b?b.textContent:''})()");
    is([btn.charCodeAt(0).toString(16),btn],['2212',lang==='uk'?'− Сет':'− Set'],lang+': the remove-a-set button starts with a real minus');
    is(await a.value("ST.draft.dayName"),'D1 · Upper Heavy · W4',lang+': the stored dayName is left as it was, for the history and exports');
    const dl=await a.value("(function(){const m=ST.mesos.find(x=>x.active);ST.draft=null;beginDay(m,0,m.weeks+1);return draftTitle(ST.draft)})()");
    is(dl,lang==='uk'?'Д1 · Upper Heavy · Розвантаження':'D1 · Upper Heavy · Deload',lang+': the deload week says so in the language');
    await a.value("(ST.draft=null,save(),1)");
    is(a.clean(),true,lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
