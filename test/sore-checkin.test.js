/* OVERHUMAN — soreness before training, on RP's scale, as a correction

   Decided with the owner (2026-12-06): soreness is a weak recovery signal,
   performance the strong one, so the answer CORRECTS the hours estimate and
   blocks nothing. Asked on the home screen only when the recommended day
   holds a muscle inside its recovery window, and in the workout before each
   muscle's first movement; not at the finish. Stored through the
   self-learning's soreCheck() (domain/muscle-rest.js): one answer per plan
   day, "a bit" 1, "strongly" 2, unnamed = fresh. "Strongly" also steers the
   day; "all good" never cuts the wait below 24 h. The workout row keeps RP's
   four answers for the set table (0..3). Pain is not soreness.

   Worked by hand, recovery window 48 h (no learned figure in a fresh state):
     A. Full Body 3× (every day trains chest). D1 trained at 08:00.
        20:00 the same day (12 h): with "all good", chest is still not
        recovered (12 < 24). Without an answer — not recovered (12 < 48).
     B. D1 trained 22:00 on day 1; at 23:30 on day 2 (25.5 h):
        with "all good" chest counts recovered (25.5 ≥ 24);
        without an answer it does not (25.5 < 48).
     C. PPL (chest on D1 Push A and D4 Push B only). D4 trained 22:00 day 1.
        Day 3 08:00 (34 h, inside the window): the day card asks; Pull A is
        recommended "because chest is still recovering". Chest answered
        "strongly". Day 3 23:00 (49 h, past the window): chest still counts
        not recovered — the recommendation stays Pull A, saying "still sore".
     D. In the workout the home answer stands in the soreness row and can be
        changed; the finish asks no soreness. Pain in the knee holds the
        squat's weight at last time's and says why.

     node test/sore-checkin.test.js                                        */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

const TRAIN=d=>"(function(){const m=ST.mesos.find(x=>x.active);beginDay(m,"+d+",1);"+
  "ST.draft.entries.forEach(en=>en.sets.forEach(s=>{s.w=s.w||40;s.reps=10;s.rir=2;s.done=true}));commitSession(ST.draft,{now:Date.now()});ST.draft=null;save();return 1})()";
const heroDay="+document.querySelector('.hero').dataset.next.split(',')[0]";
const at=(p,iso)=>p.clock.setFixedTime(new Date(iso));

(async()=>{
  for(const lang of ['uk','en']){
    /* A. 12 hours after: "all good" does not make chest recovered. */
    let a=await boot({lang,seed:'none',clock:'2026-12-07T08:00:00',state:"activateMeso(programMeso('fb3',null,3));"});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    let p=a.page;
    must(await a.value("muscleRestH('chest')")===48,'a fresh state should give chest the 48 h fallback window');
    await a.value(TRAIN(0));
    await at(p,'2026-12-07T20:00:00');
    await a.screen("TAB='train';NAV=[]",'.hero.rest');
    await a.value("(soreSheet(1),1)");
    is(await a.value("muscleTiredness().chest"),'hours',lang+': 12 h after, with no answer, chest is not recovered');
    await p.click('#sore_ok');await p.waitForTimeout(150);
    is(await a.value("({t:muscleTiredness().chest,lvl:soreNow('chest').level})"),{t:'min',lvl:0},lang+': "all good" makes chest fresh and still leaves it unrecovered at 12 h');
    const rec=await a.value("(function(){const r=ST.soreLog[ST.soreLog.length-1];return [Object.keys(r).sort(),r.ok,r.sore,r.day,r.week]})()");
    is(rec,[['at','date','day','id','mesoId','ok','sore','strength','week'],true,{},1,1],lang+': the answer is the self-learning\'s record (soreCheck): the recommended day (D2, D1 is done), all fine');
    await a.close();

    /* B. 25.5 hours after: "all good" cuts the 48 h wait, never below 24. */
    a=await boot({lang,seed:'none',clock:'2026-12-06T22:00:00',state:"activateMeso(programMeso('fb3',null,3));"});p=a.page;
    await a.value(TRAIN(0));
    await at(p,'2026-12-07T23:30:00');
    await a.screen("TAB='train';NAV=[]",'.hero');
    is(await a.value("muscleTiredness().chest||null"),'hours',lang+': 25.5 h after, with no answer, chest is not recovered (window 48 h)');
    await a.value("(soreOk(),1)");
    is(await a.value("muscleTiredness().chest||null"),null,lang+': with "all good" it counts recovered (25.5 ≥ 24)');
    await a.close();

    /* C. Strongly sore keeps a muscle unrecovered past its window. */
    a=await boot({lang,seed:'none',clock:'2026-12-06T22:00:00',state:"activateMeso(programMeso('ppl6',null,6));"});p=a.page;
    must(await a.value("(function(){const m=ST.mesos.find(x=>x.active);return dayMuscles(m,0).indexOf('chest')>=0&&dayMuscles(m,3).indexOf('chest')>=0&&dayMuscles(m,1).indexOf('chest')<0})()"),'PPL should train chest on D1 and D4 only');
    await a.value(TRAIN(3));
    await at(p,'2026-12-08T08:00:00');
    await a.screen("TAB='train';NAV=[]",'#recwhy');
    is(await a.value(heroDay),1,lang+': 34 h after Push B, Pull A is recommended');
    is(await a.value("document.querySelector('#sorechk').textContent.indexOf(tr(mn('chest')))>=0"),true,lang+': and the card says why — chest is still recovering');
    /* The line about the muscles opens the short check: the day's muscles first, every one answered "no" until it is touched. */
    await p.click('#sorechk');await a.settled();   /* the sheet has stopped moving: a finger is aimed at where the scale stands */
    is(await a.value("(function(){const D=dayMuscles(ST.mesos.find(x=>x.active),1),r=[...document.querySelectorAll('#sorelist .sorerow')].map(x=>x.dataset.m);return[r.slice(0,D.length).join()===D.join(),r.indexOf('chest')>=0]})()"),[true,true],lang+': a tap on it asks about the muscles of the day, and about chest trained yesterday');
    /* The answer is the workout's own scale (Ivan, 22 Dec: «має бути оцей слайдер, цей повзунок»): "no" at the left end; a
       finger drags it to the right end, "strongly". Nothing is stored before Done. */
    {const at=()=>a.value("(function(){const r=document.querySelector('#sorelist [data-m=\"chest\"]'),s=r.querySelector('[role=slider]'),b=r.querySelector('.k-steptrack').getBoundingClientRect();return{x:b.left,y:b.top+b.height/2,w:b.width,now:s.getAttribute('aria-valuenow'),max:s.getAttribute('aria-valuemax'),word:r.querySelector('.fbk-ans').textContent,ovals:document.querySelectorAll('#scrim .k-chip').length}})()");
    const n=await a.value('ST.soreLog.length'); let b=await at();
    is([b.now,b.max,b.word,b.ovals],['0','2',lang==='uk'?'ні':'no',0],lang+': each muscle has the scale at "no", and no chips');
    await p.mouse.move(b.x+3,b.y);await p.mouse.down();await p.mouse.move(b.x+b.w*.5,b.y,{steps:4});await p.mouse.move(b.x+b.w-2,b.y,{steps:4});await p.mouse.up();await a.settled();
    b=await at(); is([b.now,b.word,await a.value('ST.soreLog.length')-n],['2',lang==='uk'?'сильно':'strongly',0],lang+': dragged to the end it says "strongly", stored only by Done');}
    await p.click('#sore_done');await p.waitForTimeout(150);
    is(await a.value("(function(){const r=ST.soreLog[ST.soreLog.length-1];return [soreNow('chest').level,r.ok,r.sore,r.day]})()"),[2,false,{chest:2},1],lang+': "strongly" is stored as 2 on the recommended day\'s answer (soreCheck)');
    await at(p,'2026-12-08T23:00:00');
    await a.screen("TAB='train';NAV=[]",'#recwhy');
    is(await a.value("["+heroDay+",muscleTiredness().chest]"),[1,'strong'],lang+': 49 h after, past the window, strongly sore chest still steers to Pull A');
    is(await a.value("[...document.querySelectorAll('#sorechk b,#sorechk small')].map(x=>x.textContent)"),
      lang==='uk'?['Груди: ще болить','Тому сьогодні Тягни A']:['Chest: still sore','So today is Pull A'],lang+': and says why');

    /* D. The workout's row starts from the home answer and can be changed. */
    await a.value("(beginDay(ST.mesos.find(x=>x.active),0,1),openLog(),1)");
    await p.waitForTimeout(150);
    is(await a.value("({on:document.querySelector('[data-sore=\"chest\"] [role=slider]').getAttribute('aria-valuenow'),fb:ST.draft.fb.chest.sore,hint:!!document.querySelector('[data-sore=\"chest\"] .warnline')})"),
      {on:'3',fb:3,hint:true},lang+': the workout row stands at "still sore" from home, with the drop-a-set hint');
    /* The answer is a step slider (Ivan, 15 Dec): a tap on its third stop is "just healed". */
    {const b=await a.value("(function(){const r=document.querySelector('[data-sore=\"chest\"] .k-steptrack').getBoundingClientRect();return{x:r.left,y:r.top,w:r.width,h:r.height}})()");
     await p.mouse.click(b.x+b.w*5/8,b.y+b.h/2);await p.waitForTimeout(150);}
    is(await a.value("[ST.draft.fb.chest.sore,soreNow('chest').level,soreNow('chest').day]"),[2,0,0],lang+': changed in the workout to "just healed": the set table gets 2, and today\'s newest answer, for this day, says chest is fresh');
    await a.value("(ST.draft.entries.forEach(en=>en.sets.forEach(s=>{s.done=true;s.w=s.w||40;s.reps=10})),go('finish'),render(),1)");
    is(await a.value("!!document.querySelector('[id^=\"fs_\"]')"),false,lang+': the finish asks no soreness');
    await a.value("(ST.draft=null,save(),1)");
    is(a.clean(),true,lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }

  /* Every open day loads a strongly sore muscle: the advice, and Start stays. */
  {
    const a=await boot({lang:'uk',seed:'none',clock:'2026-12-07T08:00:00',state:"activateMeso(programMeso('fb3',null,3));"});
    await a.value(TRAIN(0));
    await at(a.page,'2026-12-09T08:00:00');
    await a.value("(soreAnswer(ST.mesos.find(x=>x.active),1,1,{chest:2}),1)");
    await a.screen("TAB='train';NAV=[]",'#soreadvice');
    is(await a.value("!!document.querySelector('.hero .btn.primary')"),true,'every open day loads strongly sore chest: the advice shows, and Start is still there');
    await a.close();
  }

  /* The step slider keeps "not answered" apart from "none" (Ivan, 15 Dec: the
     row as a slider). A muscle nobody answered for shows no stop and stores
     nothing; the arrow keys answer it, one stop at a time, and the slider keeps
     the focus across the redraw. */
  {
    const a=await boot({lang:'en',seed:'none',clock:'2026-12-07T18:00:00',state:"activateMeso(programMeso('fb3',null,3));"});
    const p=a.page;
    await a.value(TRAIN(0));
    await a.value("(beginDay(ST.mesos.find(x=>x.active),1,1),openLog(),1)");await p.waitForTimeout(150);
    const k=await a.value("(function(){const r=[...document.querySelectorAll('[data-sore]')].find(x=>!(ST.draft.fb[x.getAttribute('data-sore')]||{}).src);return r?r.getAttribute('data-sore'):null})()");
    must(k,'every soreness row came prefilled, so there is no unanswered one to look at');
    const S="[data-sore=\""+k+"\"] [role=slider]";
    const st=()=>a.value("(function(){const e=document.querySelector('"+S+"');const f=ST.draft.fb['"+k+"'];return[e.getAttribute('aria-valuenow'),e.getAttribute('aria-valuetext'),f&&f.sore!=null?f.sore:null,document.activeElement===e]})()");
    is(await st(),[null,'Not answered',null,false],'an unanswered muscle shows no stop and stores no answer');
    await p.focus(S);await p.keyboard.press('ArrowRight');await p.waitForTimeout(120);
    is(await st(),['0','None',0,true],'ArrowRight answers it with the first stop, "None", and keeps the focus');
    await p.keyboard.press('End');await p.waitForTimeout(120);
    is(await st(),['3','Still sore',3,true],'End takes it to "Still sore"');
    is(a.clean(),true,'slider: nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }

  /* Where the row stands (Ivan, 22 Dec: «перед кожною вправою, там, де застосовується якийсь новий м'яз… Ти не повинен
     робити його в один блок»). Push A of the push/pull/legs plan, a second week: dumbbell bench (chest), dumbbell press
     (front delt), cable fly (chest again), lateral raise (side delt), triceps extension. By hand: a row before the
     first, second, fourth and fifth movement, and none before the fly, whose muscle was asked for the bench. */
  {
    const a=await boot({lang:'uk',seed:'none',clock:'2026-12-07T18:00:00',state:"activateMeso(programMeso('ppl6',null,6));"});
    const p=a.page;
    await a.value(TRAIN(0));
    await at(p,'2026-12-14T18:00:00');
    await a.value("(beginDay(ST.mesos.find(x=>x.active),0,2),openLog(),1)");await p.waitForTimeout(150);
    must(JSON.stringify(await a.value("ST.draft.entries.map(e=>e.exId)"))===JSON.stringify(['s_dumbbell_bench_press','s_seated_dumbbell_press','s_cable_fly','s_cable_lateral_raise','s_overhead_cable_extension']),'Push A holds other movements now: work the order out again by hand');
    const order="[...document.querySelectorAll('.sorerow,.exhead')].map(e=>e.classList.contains('sorerow')?'? '+e.getAttribute('data-sore'):ST.draft.entries[+e.getAttribute('data-ei')].exId)";
    const want=['? chest','s_dumbbell_bench_press','? fdelt','s_seated_dumbbell_press','s_cable_fly','? sdelt','s_cable_lateral_raise','? triceps','s_overhead_cable_extension'];
    is(await a.value(order),want,'each muscle is asked once, right before the first movement that trains it, not all together at the top');
    await a.value("(soreLogSet('chest:3'),soreLogSet('sdelt:1'),1)");
    is(await a.value(order),want,'and the rows stay where they are once answered');
    is(await a.value("[...document.querySelectorAll('.sorerow')].every(r=>r.nextElementSibling&&r.nextElementSibling.matches('section.exblock'))"),true,'every row stands directly above its movement');
    await a.close();
  }

  /* Pain is not soreness: the squat holds last time's weight and says why. */
  {
    const a=await boot({lang:'uk',seed:'lifter'});
    const last=await a.value("lastPerf('s_back_squat').top.w");
    await a.value("(painAdd('knee'),1)");
    const en=await a.value("(function(){beginDay(ST.mesos.find(m=>m.active),1,4);const e=ST.draft.entries.find(x=>x.exId==='s_back_squat');const r={w:e.tgt.w,hint:e.hint};ST.draft=null;return r})()");
    is([en.w,/Коліно/.test(en.hint||'')],[last,true],'knee pain: the squat keeps last time\'s '+last+' kg and says it loads the painful place');
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
