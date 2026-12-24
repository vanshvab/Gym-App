/* OVERHUMAN — the lighter-day offer in the running logger (Ivan, 14 Dec; spec claude/tasks/poor-night-readiness-spec.md)

   The owner's real Hevy export and real Garmin nights, the clock at 14 Oct 2025 17:00 UTC — a
   flagged night (5 h 06, resting HR 54 over its 53 ceiling, the second running: test/night.test.js),
   and the workout he logged that evening laid out again as today's plan, nothing ticked.
     · his own history does not prove the cost (5 of 8 sessions): the logger says nothing;
     · with the proof answered as met (the one stand-in: his data cannot reach it yet), the offer
       shows with its numbers; "Lighter day" takes one rep off and adds one in reserve on the
       compound lifts only, the weight unchanged; the choice and the targets survive a real reload;
       Undo puts the plan back; the choice is kept as a value with its time.
   Both languages.

     node test/night-offer.test.js                                                             */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const CSV=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
const G=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','garmin-ivan-anon.json'),'utf8'));
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m||'not true')}
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
const PROVEN="window.nightProof=function(){return{n:9,need:8,usual:90,ok:true,drop:0.04,noise:0.02}}";
const LOG="NAV=[{screen:'log',params:{}}];render()";
(async()=>{
  for(const lang of ['en','uk']){
    const a=await boot({lang,clock:'2025-10-14T17:00:00Z'});
    if(!a){console.log('SKIP no playwright');process.exit(1)}
    await a.page.evaluate(([csv,days])=>{hevyImport(csv);closeSheet();ST.daily=days;
      const s=ST.sessions.find(x=>x.date==='2025-10-14');
      ST.draft={id:'q_night',date:'2025-10-14',started:Date.now(),mesoId:null,week:0,dayIdx:0,fb:{},dayName:'',title:{off:true,name:''},rest:null,fin:{},
        entries:s.entries.map(en=>({exId:en.exId,note:'',rest:90,sets:en.sets.filter(x=>!x.warm).map(x=>({w:x.w,reps:'',done:false})),
          tgt:{w:en.sets[0].w,reps:8,rir:2}}))};
      ST.draft.plan=planSnapshot(ST.draft.entries);save()},[CSV,G.days]);
    const ids=await a.value("ST.draft.entries.map(e=>e.exId+':'+(exById(e.exId)||{}).t)");
    await t(lang+': precondition — the 14 Oct workout is today\'s plan, with compound and isolation lifts',async()=>{
      ok(ids.some(x=>/compound$/.test(x))&&ids.some(x=>!/compound$/.test(x)),ids.join(' '));
    });
    await t(lang+': his own history does not prove it — the logger says nothing',async()=>{
      await a.screen(LOG,'.logsub');
      ok(!(await a.page.$('[data-k="night-offer"]')),'offer shown without proof');
    });
    await t(lang+': once proven, the offer shows his numbers',async()=>{
      await a.page.evaluate(PROVEN);await a.screen(LOG,'[data-k="night-offer"]');
      const tx=await a.textOf('[data-k="night-offer"]');
      ok((lang==='en'?/Short night, 2 in a row/:/Коротка ніч, 2 поспіль/).test(tx),tx);
      ok((lang==='en'?/Slept 5 h 06 min; your usual is 7 h 01 min/:/Сон 5 год 06 хв; зазвичай 7 год 01 хв/).test(tx),tx);
      ok((lang==='en'?/Resting heart rate 54, above your usual 51/:/Пульс спокою 54, вище за звичні 51/).test(tx),tx);
      ok((lang==='en'?/ran 4% lower \(9 sessions\)/:/на 4% слабші \(9 тренувань\)/).test(tx),tx);
    });
    await t(lang+': Lighter day — compound lifts one rep fewer and one more in reserve, same weight; isolation untouched',async()=>{
      await a.page.click('[data-k="night-light"]');await a.page.waitForTimeout(200);
      const r=await a.value("ST.draft.entries.map(e=>[(exById(e.exId)||{}).t,e.tgt.reps,e.tgt.rir,e.tgt.w,e.tgtPlan&&e.tgtPlan.w])");
      ok(r.every(([k,reps,rir,w,pw])=>k==='compound'?reps===7&&rir===3&&w===pw:reps===8&&rir===2),JSON.stringify(r));
      ok(await a.value("ST.draft.night.k==='light'&&ST.draft.night.at>0&&ST.draft.night.sleep===306"),'choice not kept as a value');
      ok(await a.page.$('[data-k="night-on"]')&&!(await a.page.$('[data-k="night-offer"]')),'the offer did not turn into its line');
    });
    await t(lang+': the choice and the lighter targets survive a real reload',async()=>{
      await a.page.reload({waitUntil:'load'});await a.page.waitForTimeout(800);
      await a.page.evaluate(PROVEN);await a.screen(LOG,'[data-k="night-on"]');
      ok(await a.value("ST.draft.night.k==='light'&&ST.draft.entries.some(e=>e.tgt.reps===7)"),'lost on reload');
    });
    /* The workout finished as it stands, on a copy: every set done with its target's reps and no RIR. Then the trend's rows
       and the next weight are read; the state is put back. */
    const FINISH=`(function(){const keep=JSON.stringify(ST), d=JSON.parse(JSON.stringify(ST.draft)), ids=[...new Set(d.entries.map(e=>e.exId))];
      const next=()=>ids.map(id=>(suggestLoad(id,null,1,{lo:5,hi:10})||{}).w), rows=()=>ids.map(id=>liftRowsAll(id).length), w0=next(), n0=rows();
      d.entries.forEach(e=>{e.sets.forEach(s=>{s.w=e.tgt.w;s.reps=e.tgt.reps;s.rir='';s.done=true})});
      try{commitSession(d);const S=ST.sessions.find(s=>s.id===d.id), w1=next(), n1=rows();
        return{lite:S.entries.map(e=>[(exById(e.exId)||{}).t==='compound',!!e.lite]),lower:ids.filter((id,i)=>S.entries.some(e=>e.exId===id&&e.lite)&&w1[i]<w0[i]),
          trend:ids.filter((id,i)=>S.entries.some(e=>e.exId===id&&e.lite)&&n1[i]>n0[i]),old:ST.sessions.filter(s=>s!==S&&s.entries.some(e=>e.lite)).length}}
      finally{ST=JSON.parse(keep);syncBaseReset();save()}})()`;
    await t(lang+': finished, the lifts made lighter carry the mark, are no step down in the trend and lower no weight; older workouts get no mark',async()=>{
      const r=await a.value(FINISH);
      ok(r.lite.some(x=>x[0])&&r.lite.every(([c,l])=>c===l),'the mark '+JSON.stringify(r));
      ok(!r.lower.length&&!r.trend.length&&r.old===0,JSON.stringify(r));
    });
    await t(lang+': Undo puts the plan back and the offer does not come again',async()=>{
      await a.page.click('[data-k="night-on"] button');await a.page.waitForTimeout(200);
      const u=await a.value("JSON.stringify([ST.draft.night,ST.draft.entries.map(e=>[e.tgt,e.tgtPlan])])");ok(await a.value("ST.draft.night.k==='plan'&&ST.draft.entries.every(e=>!e.tgtPlan&&(e.tgt.reps==null||(e.tgt.reps===8&&e.tgt.rir===2)))"),'plan not restored '+u.slice(0,300));
      ok(!(await a.page.$('[data-k="night-offer"]'))&&!(await a.page.$('[data-k="night-on"]')),'still drawn');
      const f=await a.value(FINISH);ok(f.lite.every(x=>!x[1]),'marked after Undo '+JSON.stringify(f));
    });
    await t(lang+': no page errors',async()=>{ok(!a.errors.length,a.errors.join(' | '))});
    await a.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
