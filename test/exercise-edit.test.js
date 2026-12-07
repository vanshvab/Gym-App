/* OVERHUMAN — any exercise can be edited, a built-in by the lifter's own
   correction kept beside the catalogue

   What the lifter saw: an exercise could only be made from scratch; the
   exercise menu in the workout had no "Edit", and a built-in could not be
   changed at all. The form preset Barbell / Isolation for a new one.

   Through the running app (test/probe.js) on the shared lifter fixture,
   whose history holds real bench-press sessions:
     · from the workout's exercise menu → Edit on Bench Press: the kind is
       locked (sets are logged); rename, add an assisting muscle, Save;
       the stored correction holds only what differs from the catalogue;
       the workout shows the new name in Ukrainian AND English (a name the
       person typed is never translated); every logged session still points
       at s_bench_press and the records still count it; kept after a reload;
     · Back to the original → the catalogue name again, stored as a value;
     · own exercise with sets logged: the kind cannot change (domain refuses);
     · typing 30 characters moves neither the field nor the screen (rule 9).

     node test/exercise-edit.test.js                                      */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'lifter',page:{isMobile:true,hasTouch:true},state:"beginDay(ST.mesos.find(m=>m.active),0,4);"});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;
    const base=await a.value("({n:ST.sessions.filter(s=>s.entries.some(e=>e.exId==='s_bench_press')).length,ei:ST.draft.entries.findIndex(e=>e.exId==='s_bench_press'),cat:CAT.find(e=>e.id==='s_bench_press')})");
    must(base.n>0&&base.ei>=0,'the fixture should have bench-press history and a bench press in today\'s workout');

    /* From the workout's exercise menu. */
    await a.screen('openLog()','.exblock');
    await p.evaluate(ei=>exMenu(ei),base.ei);await p.waitForTimeout(150);
    await p.click('#scrim [onclick*="newExSheet"]');await p.waitForTimeout(200);
    must(await p.$('#nx_name'),'Edit in the exercise menu did not open the form');
    is(await a.value("({locked:!document.querySelector('#nx_track .k-chip'),name:document.querySelector('#nx_name').value,bar:document.querySelector('#nx_save').closest('.k-bar').hidden})"),
      {locked:true,name:lang==='uk'?'Жим штанги лежачи':base.cat.name,bar:true},lang+': the form opens filled, kind locked (sets are logged), no Save until a change');

    /* Rule 9: typing does not move the field. */
    await p.waitForTimeout(500);                 // the screen's entry slide has finished
    const r0=await a.value("JSON.stringify(document.querySelector('#nx_name').getBoundingClientRect())");
    await p.fill('#nx_name','');await p.type('#nx_name','Жим лежачи на лаві 30 символів',{delay:5});
    is(await a.value("JSON.stringify(document.querySelector('#nx_name').getBoundingClientRect())"),r0,lang+': typing 30 characters does not move the name field');

    /* The catalogue lists assisting muscles for the bench, so they are open already. */
    if(await p.$('.k-row[onclick*="nxShowSec"]')){await p.click('.k-row[onclick*="nxShowSec"]');await p.waitForTimeout(120)}
    await p.click('#nx_sec .k-chip[onclick*="\'sdelt\'"]');await p.waitForTimeout(120);
    is(await a.value("document.querySelector('#nx_name').value"),'Жим лежачи на лаві 30 символів',lang+': the typed name survives a chip tap');
    await p.click('#nx_save');await p.waitForTimeout(200);

    const ov=await a.value("ST.exOv.s_bench_press");
    is([ov.name,ov.sec,ov.pri,ov.eq,ov.t,ov.track,typeof ov.at],
      ['Жим лежачи на лаві 30 символів',base.cat.sec.concat(['sdelt']),undefined,undefined,undefined,undefined,'number'],
      lang+': only what differs from the catalogue is stored, with when it was decided');
    is(await a.value("document.querySelectorAll('.exblock')["+base.ei+"].querySelector('.exname').textContent"),'Жим лежачи на лаві 30 символів',
      lang+': the workout shows the lifter\'s name, untranslated');
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    is(await a.value("({t:exTitle('s_bench_press'),sec:exById('s_bench_press').sec.indexOf('sdelt')>=0,n:ST.sessions.filter(s=>s.entries.some(e=>e.exId==='s_bench_press')).length})"),
      {t:'Жим лежачи на лаві 30 символів',sec:true,n:base.n},lang+': after a reload the change holds and every logged session still points at the same exercise');

    /* Back to the original. */
    await a.screen("NAV=[];newExSheet({id:'s_bench_press'})",'#nx_name');
    await p.click('.k-btn.ghost[onclick*="nxReset"]');await p.waitForTimeout(120);
    await p.click('#scrim .btn.primary, #scrim .btn.danger');await p.waitForTimeout(150);
    /* exTitle gives the catalogue's Ukrainian name in both languages; tr()
       turns it into the English one on screen (exercise-search.js). */
    is(await a.value("({t:exTitle('s_bench_press'),rec:Object.keys(ST.exOv.s_bench_press),on:exOvActive('s_bench_press')})"),
      {t:'Жим штанги лежачи',rec:['at'],on:false},lang+': Back to the original restores the catalogue and stores the reset as a value');

    /* An own exercise with logged sets cannot change what it records. */
    is(await a.value("(function(){const r=addCustomEx({name:'Тяга Т-грифа test',pri:['back'],eq:'barbell',t:'compound',track:'wr'});"+
      "ST.sessions[0].entries.push({exId:r.ex.id,sets:[{w:60,reps:10,done:true}]});"+
      "return [updateCustomEx(r.ex.id,{name:'Тяга Т-грифа test',pri:['back'],eq:'barbell',t:'compound',track:'time'}).err,exOvEdit('s_bench_press',{name:'Жим штанги лежачи',pri:['chest'],eq:'barbell',t:'compound',track:'time'}).err]})()"),
      ['track','track'],lang+': with sets logged, what an exercise records cannot be changed — own or built-in');

    /* The other device: the later decision wins whole, a reset included. */
    is(await a.value("(function(){const A={exOv:{s_bench_press:{at:2000}}},B={exOv:{s_bench_press:{at:1000,name:'Old name'}}};"+
      "const x=syncMerge(A,B).exOv.s_bench_press, y=syncMerge(B,A).exOv.s_bench_press;return [Object.keys(x),Object.keys(y)]})()"),
      [['at'],['at']],lang+': across devices the later decision wins, and a reset beats an older rename');

    is(a.clean(),true,lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
