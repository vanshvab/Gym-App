/* OVERHUMAN — "ticking a back extension with reps and no weight said
   'Enter weight and reps'"

   What a new lifter saw on the live logger (15 Dec): Back Extension, 15 reps
   typed, kg left empty, tick — the island said "Enter weight and reps" and the
   set stayed open. A friend: «коли натискаєш записати то 0 воно б могло і само
   додати». Ivan: «Так».

   On a movement whose load is the lifter's own body (catalogue equipment
   `bodyweight`, not an assisted one) an empty weight box now means "nothing
   added": the tick records 0 kg. Reps are still required. A barbell, dumbbell,
   machine or cable movement keeps asking, because there empty means forgotten;
   an assisted movement keeps asking, because its number is help, not load.

   The set recorded as 0 kg must then count the way any bodyweight set logged
   with 0 already counts — worked here by hand:
     tonnage    0 kg × 15 = 0 (tonnage is what was put on the bar, load.js)
     sets       erectors 1 (target), glutes 0.5 and hams 0.5 (assisting)
     load       0.45 × bodyweight (BWF s_back_extension, catalog.js) + 0
     e1RM       load × (1 + (15 + RIR 2) / 30) (Epley, S15)
     record     no "new record" for 0 kg (isPR wants a weight to beat).

   The running app (test/probe.js), iPhone 13, both languages, a real reload.
     node test/bw-empty-weight.test.js                                       */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const WARN={uk:'Внеси вагу і повтори',en:'Enter weight and reps'};

(async()=>{
  for(const lang of ['uk','en']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page, wait=ms=>pg.waitForTimeout(ms||250);
    /* Three movements in the plan day: the back extension, a barbell bench and
       an assisted pull-up, none of them logged before, every set open, no weight, no target to fill in. */
    const ids=await pg.evaluate(()=>{
      ST.settings.autoWarm=false;ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
      /* A barbell bench he has never logged: one he has would take last time's weight, as Hevy does. */
      const bench=['s_bench_press','s_pause_bench_press','s_wide_grip_bench_press','s_floor_press'].find(id=>exById(id)&&exById(id).eq==='barbell'&&!lastPerf(id,ST.draft.id));
      const want=['s_back_extension',bench,'s_assisted_pull_up'];
      want.forEach((id,i)=>{draftSwap(ST.draft,i,id);const en=ST.draft.entries[i];en.tgt={};
        en.sets.forEach(s=>{s.done=false;s.w='';s.reps='';s.warm=false;s.as={w:false,reps:false}})});
      save();TAB='train';NAV=[{screen:'log',params:{}}];render();
      return ST.draft.entries.slice(0,3).map(e=>e.exId);
    });
    await wait();
    must(ids[0]==='s_back_extension'&&/bench_press|floor_press/.test(ids[1]||'')&&ids[2]==='s_assisted_pull_up','the draft does not hold the three movements: '+ids);
    must(await pg.$('#sw_0_0')&&await pg.$('#sr_0_0'),'the logger is not drawn with the back extension first');
    /* Nothing may fill the weight in by itself (no target, no last time with a weight). */
    must(await pg.evaluate(()=>setGuess(ST.draft.entries[0],0).w===''&&setGuess(ST.draft.entries[1],0).w===''&&setGuess(ST.draft.entries[2],0).w===''),
      'a target or last time fills the weight — the case would not reproduce');
    const island=()=>pg.evaluate(()=>{const e=document.querySelector('#island');return e?e.innerText:''});
    const clearIsland=()=>pg.evaluate(()=>{const e=document.querySelector('#island');if(e)e.remove()});

    await t('ticking a back extension with reps and no weight said "Enter weight and reps" · '+lang,async()=>{
      await clearIsland();
      await pg.fill('#sr_0_0','15');
      await pg.click('.exblock:nth-of-type(1) .setrow .ck');await wait();
      const s=await pg.evaluate(()=>{const x=ST.draft.entries[0].sets[0];return{w:x.w,reps:x.reps,done:x.done}});
      ok(!(await island()).includes(WARN[lang]),'the warning came up: '+(await island()));
      is(s,{w:0,reps:15,done:true},'the set');
      is(await pg.evaluate(()=>document.querySelector('#sw_0_0').value),'0','the weight box shows');
    });
    await t('a back extension with no reps either still asks · '+lang,async()=>{
      await clearIsland();
      await pg.evaluate(()=>doneSet(0,1));await wait();
      is(await pg.evaluate(()=>({w:ST.draft.entries[0].sets[1].w,done:ST.draft.entries[0].sets[1].done})),{w:'',done:false});
      ok((await island()).includes(WARN[lang]),'no warning: '+(await island()));
    });
    await t('a barbell bench with reps and an empty kg still warns · '+lang,async()=>{
      await clearIsland();
      await pg.fill('#sr_1_0','8');
      await pg.evaluate(()=>doneSet(1,0));await wait();
      is(await pg.evaluate(()=>({w:ST.draft.entries[1].sets[0].w,done:ST.draft.entries[1].sets[0].done})),{w:'',done:false});
      ok((await island()).includes(WARN[lang]),'no warning: '+(await island()));
    });
    await t('an assisted pull-up with an empty kg still warns: help is not weight · '+lang,async()=>{
      await clearIsland();
      await pg.fill('#sr_2_0','8');
      await pg.evaluate(()=>doneSet(2,0));await wait();
      is(await pg.evaluate(()=>({w:ST.draft.entries[2].sets[0].w,done:ST.draft.entries[2].sets[0].done})),{w:'',done:false});
      ok((await island()).includes(WARN[lang]),'no warning: '+(await island()));
    });
    await t('the 0-kg set survives a reload · '+lang,async()=>{
      await pg.reload();await wait(900);
      is(await pg.evaluate(()=>{const x=ST.draft.entries[0].sets[0];return{w:x.w,reps:x.reps,done:x.done}}),{w:0,reps:15,done:true});
    });
    await t('the 0-kg back extension counts as the bodyweight rule says, worked by hand · '+lang,async()=>{
      const r=await pg.evaluate(()=>{
        const d=ST.draft, en=d.entries[0], s=en.sets[0];
        s.rir=2;
        const sess={id:'bw-t',date:d.date||today(),entries:[{exId:en.exId,sets:[s]}]};
        /* sets per muscle as the volume screens count them (volumeOf: direct, plus assisting at IND_SET);
           sessionMuscles, which counted the same, was dead code and left in audit T18 */
        const st=sessionStats(sess), v=volumeOf([sess]), mu={};
        [v.dir,v.ind].forEach(o=>Object.keys(o).forEach(k=>{mu[k]=(mu[k]||0)+o[k]}));
        const bw=bwOn(sess.date);
        return{vol:st.vol,sets:st.sets,mu:{erectors:mu.erectors,glutes:mu.glutes,hams:mu.hams},bw,
          load:loadOf(s,en.exId,sess.date),e1:e1rm(loadOf(s,en.exId,sess.date),s.reps,setRIR(s)),pr:isPR(en.exId,s,d.id)};
      });
      must(r.bw>0,'the lifter fixture has no weigh-in near the day — the load could not be checked');
      is([r.vol,r.sets],[0,1],'tonnage and working sets');
      is(r.mu,{erectors:1,glutes:0.5,hams:0.5},'sets per muscle');
      ok(Math.abs(r.load-0.45*r.bw)<1e-9,'load '+r.load+' is not 0.45 × '+r.bw);
      ok(Math.abs(r.e1-0.45*r.bw*(1+17/30))<1e-9,'e1RM '+r.e1+' is not 0.45 × '+r.bw+' × 47/30');
      ok([r.vol,r.load,r.e1].every(Number.isFinite),'NaN in '+JSON.stringify(r));
      is(r.pr,false,'0 kg read as a new record');
    });
    await t('nothing threw · '+lang,async()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
