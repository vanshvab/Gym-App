/* OVERHUMAN — an earlier plan can be continued, started over, edited,
   duplicated, archived and deleted

   The list is the "My programs" screen now (ui/screen-plans.js); folders and
   the states of a plan have their own tests (plan-folders, plan-switch).

   What the lifter saw: "Your plans" listed Hybrid Upper/Lower and CUT #1, and
   a tap on either only ever started it again from week 1. Nothing to change,
   nothing to put away, and no way back to where the plan was left.

   The scenario, through the running app (test/probe.js) on the shared lifter
   fixture — three weeks of an Upper/Lower block trained:
     1. one day of week 4 is trained (D2, through the real logger and finish);
     2. the lifter switches to a library program (Full Body 3×);
     3. back on "Your plans", the Upper/Lower plan → Continue: it is week 4
        with 1 of 3 days done, exactly as left, and the program is off;
     4. Duplicate, Archive, Delete, each from the plan's own sheet, each kept
        across a reload; delete leaves the sessions and leaves a tombstone.

   Expected values are counted off ST.sessions directly, not read off the
   function under test.

     node test/plans.test.js                                               */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
const ok=(c,what)=>is(!!c,true,what);

/* Train D2 of week 4 of the fixture's block the way the logger does it. */
const TRAIN_D2="(function(){const m=ST.mesos.find(x=>x.active);beginDay(m,1,4);"+
  "ST.draft.entries.forEach(en=>en.sets.forEach(s=>{s.w=s.w||60;s.reps=10;s.rir=2;s.done=true}));"+
  "commitSession(ST.draft,{now:Date.now()});ST.draft=null;save();})()";

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'lifter',state:TRAIN_D2});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;
    const UL=await a.value("ST.mesos.find(m=>m.active).id");
    /* Independent count: sessions of this plan in week 4, by day. */
    const w4=await a.value("ST.sessions.filter(s=>s.mesoId==='"+UL+"'&&s.week===4).map(s=>s.dayIdx)");
    must(JSON.stringify(w4)==='[1]','the fixture plus one trained day should leave exactly D2 of week 4 done, got '+JSON.stringify(w4));
    const nSess=await a.value("ST.sessions.length");

    /* 2. Switch to a library program. */
    const FB=await a.value("(function(){const m=programMeso('fb3',null,3);activateMeso(m);return m.id})()");

    /* 3. The list: the program on top and marked, the old plan under it. */
    await a.screen("NAV=[{screen:'plans',params:{}}]",'.plrow');
    const rows=await a.value("[...document.querySelectorAll('.plrow')].map(r=>({id:r.dataset.plan,on:r.dataset.st==='active'}))");
    is(rows[0],{id:FB,on:true},lang+': the plan that is on stands first, marked');
    ok(rows.some(r=>r.id===UL&&!r.on),lang+': the earlier plan is listed, not marked');

    await p.click('.plrow[data-plan="'+UL+'"]');await p.waitForTimeout(150);await p.click('#plvmore');
    await p.waitForTimeout(150);
    must(await p.$('#scrim [data-act="play"]'),'the plan sheet did not open with a Continue action');
    const acts=await a.value("[...document.querySelectorAll('#scrim [data-act]')].map(b=>b.dataset.act)");
    is(acts,['play','repeat','edit','sliders','send','copy','folder','note','archive','delete'],lang+': the sheet offers continue, start over, edit, name and look, send (Ivan, 23 Dec), duplicate, move, labels, archive, delete');
    await p.click('#scrim [data-act="play"]');
    await p.waitForTimeout(200);
    is(await a.value("({on:ST.mesos.find(m=>m.active).id,w:mesoWeek(ST.mesos.find(m=>m.id==='"+UL+"')),"+
      "done:ST.mesos.find(m=>m.id==='"+UL+"').days.map((d,i)=>dayDone(ST.mesos.find(m=>m.id==='"+UL+"'),4,i))})"),
      {on:UL,w:4,done:[false,true,false]},lang+': Continue switches the same plan on at week 4 with D2 done');
    is(await a.value("ST.mesos.filter(m=>m.id==='"+FB+"').length"),1,lang+': the program switched away from is kept');
    is(await a.value("TAB"),'train',lang+': and the training tab opens');

    /* 4a. Duplicate: a copy next to it, not on, the same days from week one. */
    await a.screen("TAB='train';NAV=[{screen:'plans',params:{}}]",'.plrow');
    await p.click('.plrow[data-plan="'+UL+'"]');await p.waitForTimeout(150);await p.click('#plvmore');await p.waitForTimeout(120);
    await p.click('#scrim [data-act="copy"]');await p.waitForTimeout(150);
    const dup=await a.value("(function(){const o=ST.mesos.find(m=>m.id==='"+UL+"'),c=ST.mesos[ST.mesos.length-1];"+
      "return{name:c.name,on:c.active,same:JSON.stringify(c.days.map(d=>d.slots.map(s=>s.exId)))===JSON.stringify(o.days.map(d=>d.slots.map(s=>s.exId))),id:c.id,ses:ST.sessions.filter(s=>s.mesoId===c.id).length}})()");
    is([dup.name,dup.on,dup.same,dup.ses],[lang==='uk'?'Upper/Lower (копія)':'Upper/Lower (copy)',false,true,0],lang+': Duplicate adds an idle copy with the same days and no history');

    /* 4b. Archive the copy: out of the list, into the archive, kept on reload. */
    await a.screen("NAV=[{screen:'plans',params:{}}]",'.plrow[data-plan="'+dup.id+'"]');
    await p.click('.plrow[data-plan="'+dup.id+'"]');await p.waitForTimeout(150);await p.click('#plvmore');await p.waitForTimeout(120);
    await p.click('#scrim [data-act="archive"]');await p.waitForTimeout(150);
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    await a.screen("NAV=[{screen:'plans',params:{}}]",'.plrow');
    is(await a.value("({arch:ST.mesos.find(m=>m.id==='"+dup.id+"').archived,row:!!document.querySelector('.plrow[data-plan=\""+dup.id+"\"]')})"),
      {arch:true,row:false},lang+': an archived plan stays archived after a reload and leaves the list');

    /* 4c. Delete is blocked while a workout of that plan is open. */
    await a.value("(function(){beginDay(ST.mesos.find(m=>m.id==='"+UL+"'),0,4);return 1})()");
    is(await a.value("planDelete(ST.mesos.find(m=>m.id==='"+UL+"'))"),false,lang+': a plan with an open workout cannot be deleted');
    await a.value("(ST.draft=null,save(),1)");

    /* 4d. Delete the program: asked first, gone after, sessions untouched, tombstone left. */
    await a.screen("NAV=[{screen:'plans',params:{}}]",'.plrow[data-plan="'+FB+'"]');
    await p.click('.plrow[data-plan="'+FB+'"]');await p.waitForTimeout(150);await p.click('#plvmore');await p.waitForTimeout(120);
    await p.click('#scrim [data-act="delete"]');await p.waitForTimeout(120);
    is(await a.value("ST.mesos.some(m=>m.id==='"+FB+"')"),true,lang+': delete asks before anything goes');
    await p.click('#scrim .btn.danger, #scrim .btn.primary');await p.waitForTimeout(150);
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    is(await a.value("({gone:!ST.mesos.some(m=>m.id==='"+FB+"'),stone:Object.keys(ST.gone||{}).indexOf('meso:"+FB+"')>=0,sess:ST.sessions.length})"),
      {gone:true,stone:true,sess:nSess},lang+': the deleted plan stays deleted, with a tombstone, and every session is still there');

    ok(a.clean(),lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }

  /* Order: the plans not on, in the lifter's own order, newest unordered first. */
  {
    const a=await boot({lang:'uk',seed:'lifter'});
    const r=await a.value("(function(){const x=programMeso('fb3',null,3),y=programMeso('ul4',null,4);x.active=false;y.active=false;"+
      "ST.mesos.push(x,y);save();const before=planList().rest.map(m=>m.id);planOrderMove(null,1,0);"+
      "return{before,after:planList().rest.map(m=>m.id),x:x.id,y:y.id}})()");
    is(r.after,[r.before[1],r.before[0]],'moving the second plan up puts it first');
    await a.page.reload({waitUntil:'load'});await a.page.waitForTimeout(700);
    is(await a.value("planList().rest.map(m=>m.id)"),r.after,'and the order holds after a reload');
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
