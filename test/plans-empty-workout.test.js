/* OVERHUMAN — "Start empty workout" on My programs

   What the owner asked for (Ivan, 14 Dec): on My programs, «Не зявилась кнопка
   з швидким стартом», then «Start empty workout , додай в my programs. Лише
   там». A workout with no plan behind it, exercises added as it goes. The
   logger could already hold one; nothing started it.

   Through the running app (test/probe.js), on the shared lifter fixture
   (9 sessions, the block "Upper/Lower" on at week 4, 0 of 3 days done this
   week), in both languages:
     1. My programs (Ivan's pick of 15 Dec, Q1: a "Quick start" section with
        one row, then a "Programs" section) shows the row #plempty: a button
        named "Start empty workout" / "Почати порожнє тренування", with
        "No plan, add as you go" / "Без плану, вправи по ходу" under it,
        Lucide's plus drawing, 44 px tall at least, its name not cut, inside
        the Quick start section and above the Programs header that holds New
        program / New folder.
     2. A tap opens the logger with a workout of no exercises, no plan
        (mesoId null), week 0, titled "Workout · <date>" / "Тренування ·
        <date>" in the header; the plan's state is not touched.
     3. A reload right after the tap: the empty workout and the logger are
        still there. A reload in the middle of it, with one exercise added
        and a set typed: the logger is still open, the exercise and the typed set are
        still there.
     4. A set ticked and the workout saved from the finish screen: one more
        session (9 → 10), its mesoId null, its dayName the same title, its one
        exercise with the one set of 60 × 8; the block still stands at week 4
        with 0 of 3 days done; no draft is left.
     5. Cancel: a second empty workout thrown away leaves 10 sessions, no
        draft, and the logger is gone from the stack.
     6. A tap while a workout is open starts no second one: the "finish it
        first" question is asked and the open draft is the same.

     node test/plans-empty-workout.test.js                                  */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
const ok=(c,what)=>is(!!c,true,what);

const PLUS=['M5 12h14','M12 5v14'];
const SUB={en:'No plan, add as you go',uk:'Без плану, вправи по ходу'};
const NAME={en:'Start empty workout',uk:'Почати порожнє тренування'};
const WORD={en:'Workout',uk:'Тренування'};
/* The date as the header writes it: today, short month — the same Intl format as fmtD. */
const DATE="fmtD(today())";
const PLAN="JSON.stringify((function(){const m=ST.mesos.find(x=>x.active);return{w:mesoWeek(m),done:m.days.filter((d,i)=>dayDone(m,mesoWeek(m),i)).length}})())";

(async()=>{
  for(const lang of ['en','uk']){
    const a=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(1)}
    const at=lang+': ';
    must(await a.value("ST.sessions.length===9&&!ST.draft"),'the fixture should start with 9 sessions and no open workout');
    const plan0=await a.value(PLAN);
    is(plan0,JSON.stringify({w:4,done:0}),at+'the fixture block stands at week 4 with 0 of 3 days done');

    /* 1 */
    await a.screen("TAB='train';NAV=[{screen:'plans',params:{}}]",'#plempty');
    const b=await a.value(`(function(){const b=document.getElementById('plempty'),r=b.getBoundingClientRect(),hd=document.getElementById('plprogs'),s=b.querySelector('.k-label');
      return{tag:b.tagName,name:b.innerText.split('\\n')[0].trim(),sub:(b.querySelector('.k-sub')||{}).textContent,paths:[...b.querySelectorAll('svg path')].map(p=>p.getAttribute('d')),h:r.height,
        inQuick:!!b.closest('#plquick'),above:!!hd&&r.bottom<=hd.getBoundingClientRect().top,headHolds:!!hd&&hd.contains(document.getElementById('plnew'))&&hd.contains(document.getElementById('plnewfolder')),
        cut:s.scrollWidth>s.clientWidth+0.5}})()`);
    is([b.tag,b.name,b.sub],['BUTTON',NAME[lang],SUB[lang]],at+'"Start empty workout" is a row button named by its own text, with its line under it');
    ok(PLUS.every(d=>b.paths.indexOf(d)>=0),at+'it carries Lucide\'s plus drawing');
    ok(b.h>=44,at+'it is at least 44 px tall (got '+b.h+')');
    is(b.cut,false,at+'its whole name shows');
    is([b.inQuick,b.above,b.headHolds],[true,true,true],at+'it stands in Quick start, above the Programs header that holds New program / New folder');

    /* 2 */
    await a.tap('#plempty');
    const title=WORD[lang]+' · '+await a.value(DATE);
    const d=await a.value("JSON.stringify({screen:NAV[NAV.length-1].screen,n:ST.draft&&ST.draft.entries.length,meso:ST.draft&&ST.draft.mesoId,week:ST.draft&&ST.draft.week,name:ST.draft&&ST.draft.dayName})");
    is(d,JSON.stringify({screen:'log',n:0,meso:null,week:0,name:title}),at+'the tap opens the logger with an empty workout of no plan, named "'+title+'"');
    is(await a.textOf('#barSub'),title,at+'the header says "'+title+'"');
    is(await a.value(PLAN),plan0,at+'starting it moves no plan');

    /* Written at once, not only when the page is hidden: iOS can kill a PWA without a pagehide. */
    is(await a.value("(function(){const x=JSON.parse(localStorage.getItem('overhuman.v1')||'{}').draft;return JSON.stringify(x&&{meso:x.mesoId,empty:!!(x.title&&x.title.empty)})})()"),
      JSON.stringify({meso:null,empty:true}),at+'the empty workout is in storage the moment it starts');
    /* 3 — closed the moment it was started (iOS stops a PWA in the background), then with a set typed */
    await a.page.reload({waitUntil:'load'}); await a.page.waitForTimeout(800);
    is(await a.value("JSON.stringify({screen:(NAV[NAV.length-1]||{}).screen,empty:!!(ST.draft&&ST.draft.title&&ST.draft.title.empty),n:ST.draft&&ST.draft.entries.length})"),
      JSON.stringify({screen:'log',empty:true,n:0}),at+'reloaded right after the tap, the empty workout and the logger are still there');
    await a.page.evaluate(()=>addEntry('s_bench_press'));
    await a.page.waitForTimeout(150);
    must(await a.page.$('#sw_0_0'),'the added exercise drew no weight field');
    await a.page.fill('#sw_0_0','60'); await a.page.fill('#sr_0_0','8');
    await a.page.waitForTimeout(150);
    await a.page.reload({waitUntil:'load'}); await a.page.waitForTimeout(800);
    const r=await a.value("JSON.stringify({screen:(NAV[NAV.length-1]||{}).screen,ex:ST.draft&&ST.draft.entries.map(e=>e.exId),w:ST.draft&&ST.draft.entries[0].sets[0].w,reps:ST.draft&&ST.draft.entries[0].sets[0].reps,name:ST.draft&&ST.draft.dayName,field:!!document.getElementById('sw_0_0')})");
    is(r,JSON.stringify({screen:'log',ex:['s_bench_press'],w:60,reps:8,name:title,field:true}),at+'after a reload mid-workout the logger, the exercise and the typed set are all still there');

    /* 4 */
    await a.tap('#view .ck');
    await a.page.evaluate(()=>{go('finish')});
    await a.page.waitForTimeout(200);
    must(await a.page.$('#view button[onclick="finishSession(false)"]'),'the finish screen has no plain Save');
    await a.tap('#view button[onclick="finishSession(false)"]');
    await a.page.waitForTimeout(300);
    const s=await a.value("JSON.stringify({n:ST.sessions.length,draft:!!ST.draft,s:(function(){const s=ST.sessions.find(x=>x.dayName&&x.mesoId==null&&x.date===today());return s&&{meso:s.mesoId,name:s.dayName,ex:s.entries.map(e=>[e.exId,e.sets.map(x=>[x.w,x.reps])])}})()})");
    is(s,JSON.stringify({n:10,draft:false,s:{meso:null,name:title,ex:[['s_bench_press',[[60,8]]]]}}),at+'saved: one more session, no plan, named "'+title+'", with its one set of 60 × 8');
    is(await a.value(PLAN),plan0,at+'the block still stands at week 4 with 0 of 3 days done');

    /* 5 */
    await a.screen("TAB='train';NAV=[{screen:'plans',params:{}}]",'#plempty');
    await a.tap('#plempty');
    must(await a.value("!!ST.draft"),'the second tap made no workout');
    await a.page.evaluate(()=>cancelDraft());
    await a.page.waitForTimeout(200);
    await a.tap('#scrim .sheetc button.primary, #scrim .sheetc button.danger:not(.ghost)');
    await a.page.waitForTimeout(200);
    is(await a.value("JSON.stringify({n:ST.sessions.length,draft:!!ST.draft,log:NAV.some(x=>x.screen==='log')})"),JSON.stringify({n:10,draft:false,log:false}),
      at+'Cancel leaves nothing: still 10 sessions, no draft, no logger');

    /* 6 */
    await a.screen("TAB='train';NAV=[{screen:'plans',params:{}}]",'#plempty');
    await a.tap('#plempty');
    const id=await a.value("ST.draft.id");
    await a.screen("NAV=[{screen:'plans',params:{}}]",'#plempty');
    await a.tap('#plempty');
    is(await a.value("JSON.stringify({id:ST.draft.id,ask:!!document.getElementById('pswdraft')})"),JSON.stringify({id:id,ask:true}),
      at+'with a workout open, the tap asks to finish it first and starts no second one');

    ok(a.clean(),at+'nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
