/* OVERHUMAN — warm-up sets go in front of the first heavy lift of each muscle,
   count towards nothing, and can be switched off

   Scenario on the shared lifter fixture's real plan, D1 "Upper Heavy"
   (bench press, barbell row, overhead press, barbell curl, triceps pushdown),
   through the running app:
     · the warmed movements are the heavy compounds that bring a muscle not
       yet trained in the workout — worked out by hand from the catalogue:
       bench (chest) yes, row (back) yes, overhead press yes only if its main
       muscle is not one of the bench's, curl and pushdown no (isolation);
     · the bench's ramp from its working weight W ≥ 60 kg: 40 % × 8, 60 % × 5,
       80 % × 3, each to the nearest 2.5 kg (a barbell's smallest jump);
     · finished with every set done, the session's working sets are exactly
       the planned ones: warm-ups count towards nothing;
     · the switch in the settings turns them off, and off holds after a reload.

     node test/warmup.test.js                                             */
const {boot,must}=require('./probe.js');

let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};

const DAY="(function(){const m=ST.mesos.find(x=>x.active);beginDay(m,0,4);return ST.draft.entries.map(en=>({id:en.exId,warm:en.sets.filter(s=>s.warm).map(s=>[s.w,s.reps]),work:en.sets.filter(s=>!s.warm).length,W:en.tgt.w}))})()";

(async()=>{
  for(const lang of ['uk','en']){
    const a=await boot({lang,seed:'lifter'});
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
    const p=a.page;
    const cat=await a.value("(function(){const o={};['s_bench_press','s_barbell_row','s_overhead_press','s_barbell_curl','s_triceps_pushdown'].forEach(id=>{const e=exById(id);o[id]={pri:e.pri,t:e.t}});return o})()");
    must(cat.s_bench_press.t==='compound'&&cat.s_barbell_curl.t==='isolation','the catalogue types are not what this test reasons from: '+JSON.stringify(cat));
    const ohpWarm=!cat.s_overhead_press.pri.every(k=>cat.s_bench_press.pri.concat(cat.s_barbell_row.pri).indexOf(k)>=0);

    const d=await a.value(DAY);
    is(d.map(e=>[e.id,e.warm.length>0]),[['s_bench_press',true],['s_barbell_row',true],['s_overhead_press',ohpWarm],['s_barbell_curl',false],['s_triceps_pushdown',false]],
      lang+': warm-ups only before the heavy lifts that bring a new muscle');
    const b=d[0], r25=x=>Math.round(x/2.5)*2.5;
    must(b.W>=60,'the fixture bench should be 60 kg or more, got '+b.W);
    is(b.warm,[[r25(b.W*0.4),8],[r25(b.W*0.6),5],[r25(b.W*0.8),3]],lang+': the bench ramp is 40/60/80 % of '+b.W+' kg for 8, 5, 3');

    /* Finish with everything done: the working sets are the planned ones. */
    const planned=await a.value("ST.draft.entries.map(en=>en.sets.filter(s=>!s.warm).length)");
    const sid=await a.value("(function(){ST.draft.entries.forEach(en=>en.sets.forEach(s=>{s.w=s.w||40;s.reps=s.reps||8;s.rir=s.warm?'':2;s.done=true}));return commitSession(ST.draft,{now:Date.now()})&&ST.sessions[0].id})()");
    is(await a.value("ST.sessions.find(s=>s.id==='"+sid+"').entries.map(en=>workSets(en).length)"),planned,lang+': warm-ups count towards nothing — the working sets are exactly the planned ones');

    /* The switch, kept as false. */
    await a.screen("TAB='me';NAV=[];setSheet();go('setTrain')",'.swrow[onclick*="setAutoWarmS"]');
    await p.click('.swrow[onclick*="setAutoWarmS"]');await p.waitForTimeout(150);
    await p.reload({waitUntil:'load'});await p.waitForTimeout(700);
    is(await a.value("ST.settings.autoWarm"),false,lang+': switching it off is stored as false and kept after a reload');
    is((await a.value(DAY)).every(e=>!e.warm.length),true,lang+': and then no warm-up sets are added');
    await a.value("(ST.draft=null,save(),1)");

    is(a.clean(),true,lang+': nothing threw'+(a.errors.length?': '+a.errors[0]:''));
    await a.close();
  }
  /* A muscle already warmed is not warmed again: PPL "Push B" (programs.js
     P_PPL6) opens with an incline press and then a flat press — both chest.
     By hand: the incline gets the ramp, the flat press does not. */
  {
    const a=await boot({lang:'uk',seed:'none',state:"activateMeso(programMeso('ppl6',null,6));"});
    const r=await a.value("(function(){const m=ST.mesos.find(x=>x.active);ST.draft=null;ST.sessions.push({id:'old',date:addDays(today(),-7),mesoId:'x',week:1,dayIdx:0,entries:m.days[3].slots.map(sl=>({exId:sl.exId,sets:[{w:60,reps:10,rir:2,done:true}]}))});"+
      "beginDay(m,3,1);return ST.draft.entries.slice(0,2).map(en=>({pri:exById(en.exId).pri,t:exById(en.exId).t,warm:en.sets.some(s=>s.warm)}))})()");
    must(r[0].t==='compound'&&r[1].t==='compound'&&r[0].pri[0]===r[1].pri[0],'Push B should open with two compound presses for the same muscle: '+JSON.stringify(r));
    is(r.map(x=>x.warm),[true,false],'the second press for the same muscle gets no warm-up');
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
