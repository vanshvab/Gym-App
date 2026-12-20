/* "3.2 km on the treadmill after the weights was missing from the week's
   cardio and from Triathlon" (audit TRK-8, 15 Dec).

   A gym workout with a treadmill block (3.2 km / 20 min, typed in the logger)
   and a run logged on its own (5.2 km / 28 min). The week's cardio, its
   distance and the triathlon's running take in both; a watch that recorded
   the same treadmill is not counted twice; a loaded movement measured in
   metres (Hevy's Walking Lunge, 0.02 km) is not cardio. Expected values are
   the sums of what was typed, worked out by hand: 20 + 28 = 48 min,
   3.2 + 5.2 = 8.4 km. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}
const r1=x=>Math.round(x*10)/10;

(async function(){
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-15T18:00:00',page:{viewport:{width:390,height:664}}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  const week=function(){return pg.evaluate(function(){const w=actWeek(1)[0];
    const tri={};actsIn(addDays(today(),-90),addDays(today(),1)).forEach(function(a){const k=a.type==='treadmill'?'run':a.type;tri[k]=(tri[k]||0)+(+a.dist||0)});
    return {dur:w.dur,dist:Math.round(w.dist*100)/100,n:w.n,run:Math.round((tri.run||0)*100)/100}})};
  const base=await week();

  await pg.evaluate(function(){
    ST.activities=(ST.activities||[]).filter(function(a){return a.date!==today()});
    beginEmpty();
    addEntry('s_bench_press');addEntry('s_treadmill');
    const D=ST.draft;
    setVal(0,0,'w','92.5');setVal(0,0,'reps','10');doneSet(0,0);
    setVal(1,0,'km','3.2');setVal(1,0,'min','20');doneSet(1,0);
    finishSession(false);
    addAct({type:'run',dist:5.2,dur:28,hr:150});
    save();
  });
  await t('the treadmill block and the run both count in the week: 48 min, 8.4 km more',async function(){
    const w=await week();
    eq({dur:r1(w.dur-base.dur),dist:r1(w.dist-base.dist)},{dur:48,dist:8.4},'week cardio added');
  });
  await t('Triathlon running takes in the treadmill: 8.4 km more',async function(){
    const w=await week(); eq(r1(w.run-base.run),8.4,'running km added');
  });
  await t('after a real reload the week still reads the same',async function(){
    const url=pg.url().split('?')[0];
    await pg.goto('about:blank');await pg.goto(url,{waitUntil:'load'});
    await pg.waitForFunction(function(){return typeof render==='function'&&document.getElementById('view')&&document.getElementById('view').children.length>0});
    const w=await week();
    eq({dur:r1(w.dur-base.dur),dist:r1(w.dist-base.dist)},{dur:48,dist:8.4},'week cardio after reload');
  });
  await t('a watch that recorded the treadmill the same day is counted once, by the watch',async function(){
    await pg.evaluate(function(){addAct({type:'treadmill',dist:3,dur:21,source:'garmin',ext:'test:tm'})});
    const w=await week();
    eq({dur:r1(w.dur-base.dur),dist:r1(w.dist-base.dist)},{dur:49,dist:8.2},'28 + 21 min, 5.2 + 3 km');
  });
  await t('Walking Lunge measured in metres (the real Hevy export) is not cardio',async function(){
    const n=await pg.evaluate(function(){
      const ex={id:'c_wl',name:'Walking Lunge (Dumbbell)',custom:true};
      return exTrack(ex)});
    eq(n,'wr','track of Walking Lunge');
  });
  await t('the Activities screen draws the week with the block in it',async function(){
    const txt=await pg.evaluate(function(){TAB='me';NAV=[{screen:'acts'}];try{render()}catch(e){return 'ERR '+e.message}return actWeekCard()});
    if(!/>8[.,]2</.test(txt))throw new Error('week card has no 8.2 km: '+txt.slice(0,300));
  });
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
