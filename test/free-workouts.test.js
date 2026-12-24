/* OVERHUMAN — a workout done without a plan can be done again, and a mesocycle can be cancelled

   A tester, 21 Dec: «Порожнє тренування не зберігається в тренуваннях. Лише в історії… Повернути людям виконані
   порожні тренування»; «В програмі не можна скасувати мезоцикл і обрати інший підхід».

   Through the running app (test/probe.js), the shared lifter fixture, both languages. By hand:
     - no empty workout done: no "My workouts" on My programs;
     - three done (the same two movements on 1 and 8 Dec in another order, one other on 5 Dec): two rows, the pair
       first, dated 8 Dec, done 2 times;
     - "Do it again": a workout of no plan with those two movements, 3 and 2 empty sets (the warm-up is not counted);
     - "Save as a program", saved for later: one more programme of one day with 3 and 2 sets, the one that is on stays on;
     - "Cancel mesocycle" → "Just train": the programme that is on has no block and this week's sets, the block is
       left unfinished at week 4; after a reload the same; Continue brings week 4 back.

     node test/free-workouts.test.js                                          */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
const PLANS="TAB='train';NAV=[{screen:'plans',params:{}}]";

(async()=>{
  for(const lang of ['en','uk']){
    const a=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}}), at=lang+': ';
    if(!a){console.log('SKIP: playwright is not installed here');process.exit(1)}
    await a.screen(PLANS,'#plempty');
    is(await a.value("!!document.getElementById('plfree')"),false,at+'with none done there is no section');
    const ids=await a.value("(function(){const p=ST.mesos.find(m=>m.active).days.flatMap(d=>d.slots.map(s=>s.exId));return[...new Set(p)].slice(0,3)})()");
    must(ids.length===3,'three movements in the fixture plan');
    await a.value(`(function(){const set=(n,w)=>Array.from({length:n},()=>({w:40,reps:10,rir:2,done:true,warm:false})).concat(w?[{w:20,reps:10,done:true,warm:true}]:[]);
      const add=(id,date,en)=>ST.sessions.push({id:id,date:date,started:Date.parse(date+'T10:00:00'),mesoId:null,week:0,dayIdx:0,title:{empty:true},dayName:'Workout',durationMin:40,entries:en});
      const [A,B,C]=${JSON.stringify(ids)};
      add('fr1','2026-12-01',[{exId:B,sets:set(2)},{exId:A,sets:set(2)}]);
      add('fr2','2026-12-05',[{exId:C,sets:set(4)}]);
      add('fr3','2026-12-08',[{exId:A,sets:set(3,true)},{exId:B,sets:set(2)}]);save();return 1})()`);
    await a.screen(PLANS,'#plfree');
    is(await a.value("[...document.querySelectorAll('#plfree .plfrrow')].map(r=>r.dataset.free)"),['fr3','fr2'],at+'the workouts done stand on My programs, the same movements once');
    is(await a.value("freeWorkouts().map(x=>x.n)"),[2,1],at+'and how many times each');

    await a.tap('[data-free="fr3"] .plgo'); await a.tap('#scrim [data-act="again"]');
    is(await a.value("[ST.draft.mesoId,ST.draft.entries.map(e=>[e.exId,e.sets.length,e.sets.some(s=>s.done)])]"),[null,[[ids[0],3,false],[ids[1],2,false]]],at+'"Do it again" opens the same movements and sets, nothing ticked');
    await a.page.evaluate(()=>{ST.draft=null;save()});

    await a.screen(PLANS,'#plfree');
    const on=await a.value("ST.mesos.find(m=>m.active).id"), n0=await a.value("ST.mesos.length");
    await a.tap('[data-free="fr3"] .plgo'); await a.tap('#scrim [data-act="save"]');
    await a.page.evaluate(()=>{runStartNow(true)});
    is(await a.value("(function(){const m=ST.mesos[ST.mesos.length-1];return[ST.mesos.length,m.active,m.days.map(d=>d.slots.map(s=>[s.exId,s.ws[0]]))]})()"),[n0+1,false,[[[ids[0],3],[ids[1],2]]]],at+'"Save as a program" makes a programme of that day');
    is(await a.value("ST.mesos.find(m=>m.active).id"),on,at+'and the one that is on stays on');

    const now=await a.value("(function(){const m=ST.mesos.find(x=>x.active);return m.days.map(d=>d.slots.map(s=>s.ws[3]))})()");
    await a.screen("TAB='train';NAV=[{screen:'mesoEdit',params:{id:'"+on+"'}}]",'#peway');
    await a.tap('#peway button'); await a.tap('#planway [data-act="plain"]');
    const st="(function(){const m=ST.mesos.find(x=>x.active),o=ST.mesos.find(x=>x.id==='"+on+"');return[!!m.plain,m.days.map(d=>d.slots.map(s=>s.ws[0])),planStatus(o).s,planStatus(o).week]})()";
    is(await a.value(st),[true,now,'stopped',4],at+'the mesocycle is cancelled: the same days and this week\'s sets without a block, the block left at week 4');
    await a.page.reload({waitUntil:'load'});await a.page.waitForTimeout(600);
    is(await a.value(st),[true,now,'stopped',4],at+'the same after a reload');
    await a.page.evaluate("planResume(ST.mesos.find(x=>x.id==='"+on+"'))");
    is(await a.value("(function(){const m=ST.mesos.find(x=>x.active);return[m.id,mesoWeek(m)]})()"),[on,4],at+'and it can be continued from week 4');
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
