/* OVERHUMAN — "is the rest timer in Settings used in the workout?"
   Ivan, 15 Dec: «І я не певен що таймер в налаштуваннях працює в тренуванні».
   It was not. The setting (ST.settings.rest) was COPIED into every plan slot
   and every workout entry the moment it was made, so changing it later
   changed nothing: a workout from the plan still ran 2:30, and a running
   workout kept the number it started with.

   Now a rest is stored only where the person picked it for one movement
   (the rest sheet in the workout, the slot editor in the plan); everything
   else is null and read live through restFor() (domain/session.js). A plan
   from before holds the copies; they are taken back once where the state
   arrives (normalizePlans → restOwnPlan): a rest equal to the setting as it
   stands becomes null, a different one is a choice and stays.

   Expected values by hand: REST_STEPS go by 15 s, so from 150 s two steps
   down is 120 s, one up from there 135 s. The warm-up rest is half the
   working rest rounded to 15 s, between 60 and 90 s (warmup.js): 120 → 60.

   Everything runs on the shared lifter fixture through the real page, with a
   real reload where the case is "a plan stored before". */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

/* In the page: Settings (a screen since 20 Dec, left with its Back), its − / + the way the screen does it. */
const PAGE=`
window.__w=()=>new Promise(r=>setTimeout(r,150));
window.__setRest=async function(steps){setSheet();await __w();for(let i=0;i<Math.abs(steps);i++)restStep(steps<0?-1:1);navBack();await __w();return ST.settings.rest};
window.__tick=function(ei){const d=ST.draft,en=d.entries[ei];
  if(!en.sets.some(s=>!s.warm&&!s.done))en.sets.push(newSetFor('wr',''));
  const si=en.sets.findIndex(s=>!s.warm&&!s.done),s=en.sets[si];if(s.w==='')s.w=60;if(s.reps==='')s.reps=8;
  skipRest();doneSet(ei,si);return ST.draft.rest?ST.draft.rest.total:null};
window.__log=async function(){TAB='train';NAV=[{screen:'log',params:{}}];render();await __w()};
window.__chip=function(ei){const c=document.querySelectorAll('.exchips')[ei];const b=c&&c.querySelector('.chipbtn');return b?b.textContent.trim():null};
`;

(async()=>{
  /* A plan stored by the app before this fix: every slot holds the setting's
     copy and the plan has no restOwn mark. The fixture's plan is exactly
     that once the mark is taken off; the reload is the app starting. */
  const P=await boot({lang:'en',seed:'lifter',state:'ST.mesos.forEach(m=>{delete m.restOwn})',
    page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page;
  const reload=async()=>{await pg.reload({waitUntil:'load'});await pg.waitForTimeout(700);await pg.evaluate(PAGE)};
  await reload();

  await t('the rest time chosen in Settings is the one the workout\'s timer runs — a workout from the plan',async()=>{
    const r=await pg.evaluate(async()=>{
      const m=ST.mesos.find(x=>x.active);
      const was=ST.settings.rest, now=await __setRest(-2);
      beginDay(m,0,mesoWeek(m));await __log();
      const ei=ST.draft.entries.findIndex(en=>trackHasSets(exTrack(exById(en.exId))));
      return{was,now,timer:__tick(ei),chip:__chip(ei)};
    });
    is([r.was,r.now],[150,120],'the setting did not move as the screen moves it');
    is(r.timer,120,'the plan workout ran its own copy of the old setting');
    ok(/2:00/.test(r.chip),'the movement still says '+r.chip);
  });

  await t('the rest time chosen in Settings is the one the workout\'s timer runs — changed during the workout',async()=>{
    const r=await pg.evaluate(async()=>{
      const now=await __setRest(1);
      return{now,timer:__tick(0),chip:__chip(0)};
    });
    is(r.now,135);
    is(r.timer,135,'the running workout kept the rest it started with');
    ok(/2:15/.test(r.chip),'the movement still says '+r.chip);
  });

  await t('the warm-up rest follows the Settings rest too',async()=>{
    is(await pg.evaluate(async()=>{await __setRest(-1);return warmRest(ST.draft.entries[0])}),60);
  });

  await t('leaving the Settings rest alone asks nothing at the finish',async()=>{
    const r=await pg.evaluate(()=>routineChanges(ST.draft).filter(c=>c.t==='rest'));
    is(r,[],'"update the program?" would list a rest nobody changed');
  });

  await t('a rest chosen for one movement still wins — in the workout, over a later change of the setting',async()=>{
    const r=await pg.evaluate(async()=>{
      /* Chosen equal to the setting as it stands: still a choice. */
      const def=ST.settings.rest; editRest(1);setRest(1,def);
      await __setRest(-2);
      return{def,now:ST.settings.rest,t1:__tick(1),t0:__tick(0)};
    });
    is(r.now,r.def-30);
    is(r.t1,r.def,'the movement whose rest was picked followed the setting');
    is(r.t0,r.now,'the other movement did not follow the setting');
  });

  await t('a rest chosen for one movement still wins — after the app is reopened',async()=>{
    /* Reopened while the setting equals the picked rest: the one case where
       a choice looks like a copy of the setting. */
    is(await pg.evaluate(()=>__setRest(2)),120);
    await reload();
    const r=await pg.evaluate(async()=>{await __setRest(3);return{set:ST.settings.rest,t1:__tick(1),t0:__tick(0)}});
    is(r.t1,120,'the picked rest was taken for a copy of the setting and dropped');
    is(r.t0,r.set);
  });

  await t('a rest chosen for one movement still wins — in the plan',async()=>{
    const r=await pg.evaluate(async()=>{
      ST.draft=null;save();
      const m=ST.mesos.find(x=>x.active);
      planSetRest(m,0,1,210);
      const now=await __setRest(-3);
      beginDay(m,0,mesoWeek(m));await __log();
      return{now,t1:__tick(1),t0:__tick(0),own:m.restOwn,slots:m.days[0].slots.map(s=>s.rest)};
    });
    is(r.t1,210,'the slot whose rest was picked followed the setting');
    is(r.t0,r.now,'the other slots did not follow the setting');
    ok(r.own===true,'the plan was not marked as cleaned once');
    is(r.slots,[null,210,null,null,null]);
  });

  await t('a stored plan keeps a rest that differs from the setting: that one was picked',async()=>{
    const r=await pg.evaluate(()=>{
      const def=restDefault();
      const m={days:[{slots:[{rest:def},{rest:def+60},{rest:0},{}]}]};
      const moved=restOwnPlan(m), again=restOwnPlan(m);
      return{moved,again,r:m.days[0].slots.map(s=>s.rest),want:def+60};
    });
    is(r.moved,true);is(r.again,false,'done more than once');
    is(r.r,[null,r.want,null,null]);
  });

  await t('the rest time chosen in Settings is the one the workout\'s timer runs — an empty workout',async()=>{
    const r=await pg.evaluate(async()=>{
      ST.draft=null;save();
      beginEmpty();await __w();addEntry('s_bench_press');await __log();
      const a=__tick(0), set1=ST.settings.rest;
      const set2=await __setRest(2);
      return{a,set1,set2,b:__tick(0),chip:__chip(0)};
    });
    is(r.a,r.set1);
    is(r.b,r.set2,'the empty workout kept the rest it was added with');
    ok(r.chip&&r.chip.indexOf(fmt(r.set2))>=0,'the movement says '+r.chip);
  });

  await t('a plan made now follows Settings',async()=>{
    const r=await pg.evaluate(async()=>{
      ST.draft=null;save();
      const m=newMeso({name:'Rest',weeks:4,days:[{name:'A',slots:[{exId:'s_back_squat',sets:3}]}]});
      const sl=planNewSlot(m,'s_lateral_raise',{});
      const now=await __setRest(-1);
      return{a:m.days[0].slots[0].rest,b:sl.rest,own:m.restOwn,ra:restFor(m.days[0].slots[0]),rb:restFor(sl),now};
    });
    is([r.a,r.b,r.own],[null,null,true]);
    is([r.ra,r.rb],[r.now,r.now]);
  });

  await t('nothing threw',async()=>ok(P.clean(),P.errors.join(' ; ')));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
function fmt(s){return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
