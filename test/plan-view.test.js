/* OVERHUMAN — a program opens to be looked at first, and changes in place without accidents

   What the lifter saw (Vanshvab, 28 Dec): a tap on a program in My programs threw up a list of actions at once —
   continue, start over, edit, look, send, duplicate, move — «не можу навіть переглянути». Then, of the first picture:
   «по кліку на програму я хочу відразу відкрити цю програму, щоб бачити скільки сетів … і відразу там міняти все»,
   «щоб не було можливості напартачити випадково».

   Through the running app (test/probe.js) on the shared lifter fixture, both languages:
     1. a tap on a program opens its page, not a sheet; the page lists every exercise of every day with this week's sets,
        counted here off ST.mesos and plannedSets independently of the page;
     2. nothing on the list itself changes a number: the rows hold no − / + ;
     3. a tap on an exercise opens its sheet with the sets; − takes one set off, the row says so, Undo shows;
     4. Undo puts the program back exactly as it was (the whole meso record compared);
     5. ⋯ opens the same actions as before; Edit opens the editor; a program deleted from its page returns to the list.

     node test/plan-view.test.js                                                                                     */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'lifter',state:"(function(){const x=programMeso('fb3',null,3);x.active=false;ST.mesos.push(x);save()})()"});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page, tap=async(sel,ms)=>{must(await p.$(sel),'nothing to tap at '+sel);await p.click(sel);await p.waitForTimeout(ms||250)};
    const id=await a.value("ST.mesos.find(m=>m.active).id");
    await a.screen("TAB='train';NAV=[{screen:'plans',params:{}}]",'.plrow[data-plan="'+id+'"]');

    /* 1 */
    await tap('.plrow[data-plan="'+id+'"]',400);
    is([await a.value("NAV[NAV.length-1].screen"),await a.value("!!document.querySelector('#scrim .sheet')")],['planView',false],lang+': a tap on a program opens its page, no sheet over it');
    const want=await a.value("(function(){const m=ST.mesos.find(x=>x.id==='"+id+"'),w=mesoWeek(m);return m.days.map((d,di)=>d.slots.map((s,si)=>s.exId+':'+plannedSets(m,di,si,w)))})()");
    const got=await a.value("[...document.querySelectorAll('.plvday')].map(d=>[...d.querySelectorAll('.k-row[data-slot]')].map(r=>r.dataset.ex+':'+parseInt(r.querySelector('.k-value').textContent)))");
    is(got,want,lang+': every day, every exercise and this week\'s sets are on the page');

    /* the same for a program that is not on, in the list under it */
    const other=await a.value("ST.mesos.find(m=>!m.active).id");
    await a.value("(navBack(),1)");await p.waitForTimeout(300);
    await tap('.plrow[data-plan="'+other+'"]',400);
    is([await a.value("NAV[NAV.length-1].screen"),await a.value("NAV[NAV.length-1].params.id"),await a.value("!!document.querySelector('#scrim .sheet')")],['planView',other,false],lang+': so does one that is not on');
    await a.value("(navBack(),1)");await p.waitForTimeout(300);
    await tap('.plrow[data-plan="'+id+'"]',400);

    /* 2 */
    is(await a.value("document.querySelectorAll('.plvday button:not(.k-row)').length"),0,lang+': the list holds no button but the exercises themselves: a scroll cannot change a number');

    /* 3 */
    const before=await a.value("JSON.stringify(ST.mesos.find(x=>x.id==='"+id+"'))");
    const n0=want[0][0].split(':')[1]|0;
    is(await a.value("!!document.getElementById('plvundo')"),false,lang+': nothing changed, no Undo');
    await tap('.plvday .k-row[data-slot="0.0"]',450);
    is(await a.value("+document.getElementById('pe_sv').textContent"),n0,lang+': the exercise\'s sheet shows its sets this week');
    await tap('#pe_sm',250);
    is(await a.value("+document.getElementById('pe_sv').textContent"),n0-1,lang+': − takes one set off');
    await a.value("(closeSheet(),1)");await p.waitForTimeout(250);
    is(await a.value("parseInt(document.querySelector('.plvday .k-row[data-slot=\"0.0\"] .k-value').textContent)"),n0-1,lang+': the row says so at once');
    is(await a.value("!!document.getElementById('plvundo')"),true,lang+': and Undo is offered');

    /* 4 */
    await tap('#plvundo',300);
    is(await a.value("JSON.stringify(ST.mesos.find(x=>x.id==='"+id+"'))"),before,lang+': Undo puts the program back exactly as it was');
    is(await a.value("!!document.getElementById('plvundo')"),false,lang+': and goes away');

    /* 5 */
    await tap('#plvmore',350);
    is(await a.value("[...document.querySelectorAll('#scrim [data-act]')].map(b=>b.dataset.act).includes('edit')&&[...document.querySelectorAll('#scrim [data-act]')].map(b=>b.dataset.act).includes('delete')"),true,lang+': ⋯ opens the program\'s actions');
    await a.value("(closeSheet(),1)");await p.waitForTimeout(200);
    /* Edit, the Hevy way: the same cards editable, Save only after a change, leaving unsaved asks and puts it back */
    await tap('#plvedit',350);
    is(await a.value("NAV.map(n=>n.screen)"),['plans','planView','planEdit'],lang+': Edit opens the cards to change');
    is(await a.value("document.getElementById('plesave').classList.contains('k-idle')"),true,lang+': nothing changed, Save is not offered');
    await tap('.plxe[data-slot="0.0"] [data-act="addset"]',300);
    is([await a.value("document.querySelectorAll('.plxe[data-slot=\"0.0\"] .plsets .setrow').length"),await a.value("document.getElementById('plesave').classList.contains('k-idle')")],[n0+1,false],lang+': Add set adds a row and Save shows');
    await tap('.k-back',350);
    is(await a.value("!!document.querySelector('#scrim .sheet')&&NAV[NAV.length-1].screen"),'planEdit',lang+': Back with a change asks first');
    await a.value("window.__ok()");await p.waitForTimeout(350);
    is([await a.value("NAV.map(n=>n.screen)"),await a.value("JSON.stringify(ST.mesos.find(x=>x.id==='"+id+"'))")],[['plans','planView'],before],lang+': Don\'t save puts the program back exactly');
    await tap('#plvedit',350);await tap('.plxe[data-slot="0.0"] [data-act="addset"]',300);await tap('#plesave',350);
    is([await a.value("NAV.map(n=>n.screen)"),await a.value("(function(){const m=ST.mesos.find(x=>x.id==='"+id+"');return plannedSets(m,0,0,mesoWeek(m))})()")],[['plans','planView'],n0+1],lang+': Save keeps it and returns to the page');
    await tap('#plvmore',350);await tap('#scrim [data-act="delete"]',350);
    await a.value("(function(){const b=[...document.querySelectorAll('#scrim button')].find(x=>/danger|bad/.test(x.className)&&!x.dataset.act);if(b)b.click();return 1})()");
    await p.waitForTimeout(350);
    is([await a.value("ST.mesos.some(m=>m.id==='"+id+"')"),await a.value("NAV.map(n=>n.screen)")],[false,['plans']],lang+': deleted from its page, the program is gone and the list is back');
    await a.close&&a.close();
  }
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log(pass+' passed, '+(fail+1)+' failed');process.exit(1)});
