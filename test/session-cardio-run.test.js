/* "I did my workout, added ten minutes of treadmill at the end, and Sport > Run
   does not show it" (Ivan, 27 Dec).

   A workout with bench press and a treadmill block (1.6 km / 10 min) is one
   record. It has to be seen in the gym and in Run (the Sport page, its history
   and Analytics), once in every total. Workouts logged before the fix are read
   the same way. A morning run from a watch is another run and hides nothing;
   the watch's record of the treadmill itself still counts once, by the watch.
   Expected values are what was typed, added by hand. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}

(async function(){
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-15T21:00:00',page:{viewport:{width:390,height:844}}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  /* 62 minutes from 19:00 local; the same workout two months earlier. */
  await pg.evaluate(function(){
    const mk=function(id,d,last){return{id:id,date:d,started:new Date(d+'T19:00:00').getTime(),durationMin:62,mesoId:null,entries:[
      {exId:'s_bench_press',sets:[{w:70,reps:8,rir:2,done:true}]},last]}};
    const tm=function(){return{exId:'s_treadmill',sets:[{km:1.6,sec:600,done:true}]}};
    ST.activities=[];
    ST.sessions=[mk('now',today(),tm()),mk('old',addDays(today(),-60),tm()),mk('ell',addDays(today(),-1),{exId:'s_elliptical',sets:[{km:'',sec:900,done:true}]})];
    save();
  });
  const show=function(tab,key,sc){return pg.evaluate(function(a){closeSheet();NAV=[];viewSet(a[1],a[2]);setTab(a[0]);
    return[].map.call(document.querySelectorAll('.actlist .actrow'),function(e){return e.innerText.replace(/\s+/g,' ')})},[tab,key,sc])};
  const sum=function(){return pg.evaluate(function(){const s=endurSum(sportList('run'),'run',today(),addDays(today(),1)),w=actsIn(today(),addDays(today(),1));
    return{n:s.n,dur:s.dur,dist:Math.round(s.dist*100)/100,week:w.length}})};

  await t('Sport > Run lists the treadmill of today\'s workout and of one two months ago',async function(){
    const r=await show('train','sport.scope','run');
    eq(r.length,2,'rows in Run');
    if(!/1\.6 km/.test(r[0])||!/part of a gym workout/.test(r[0]))throw new Error('row: '+r[0]);
  });
  await t('it is counted once: 1 workout, 10 min, 1.6 km today, and once in the week',async function(){
    eq(await sum(),{n:1,dur:10,dist:1.6,week:1},'today');
  });
  await t('Analytics > Run has it in the last four weeks',async function(){
    const txt=await pg.evaluate(function(){viewSet('stats.scope','run');return statsSport('run').join('')});
    if(!/1\.6 km/.test(txt))throw new Error('no 1.6 km');
  });
  await t('the table on a computer has it in Run, and in All the workout is one row',async function(){
    const r=await pg.evaluate(function(){return{run:dksRows('run').map(function(x){return[x.f.id,x.min,x.dist]}),all:dksRows('all').length}});
    eq(r,{run:[['now',10,1.6],['old',10,1.6]],all:3},'rows');
  });
  await t('an elliptical is under Other, by its own name',async function(){
    const txt=await pg.evaluate(function(){NAV=[];viewSet('sport.scope','other');setTab('train');return document.getElementById('view').innerText});
    if(!/Elliptical/.test(txt))throw new Error('no Elliptical in Other');
  });
  await t('a tap on the row opens the workout, and the treadmill is in it',async function(){
    await show('train','sport.scope','run');
    await pg.click('.actlist .actrow');
    const txt=await pg.evaluate(function(){return document.querySelector('.hsheet').innerText.replace(/\s+/g,' ')});
    if(!/Treadmill/i.test(txt)||!/1\.6 km · 10 min/.test(txt)||!/70 kg × 8/.test(txt))throw new Error('sheet: '+txt);
  });
  await t('a watch\'s run in the morning is another run: both are there, in Run and in the week',async function(){
    await pg.evaluate(function(){addAct({type:'run',t:'07:00',dist:5,dur:30,source:'garmin',ext:'test:am'})});
    eq(await sum(),{n:2,dur:40,dist:6.6,week:2},'5 + 1.6 km, 30 + 10 min');
  });
  await t('the watch\'s own record of that treadmill replaces the block',async function(){
    await pg.evaluate(function(){addAct({type:'treadmill',t:'19:50',dist:1.7,dur:11,source:'garmin',ext:'test:tm'})});
    eq(await sum(),{n:2,dur:41,dist:6.7,week:2},'5 + 1.7 km, 30 + 11 min');
  });
  await t('a watch record with no start time still counts for the block',async function(){
    await pg.evaluate(function(){ST.activities=[];addAct({type:'treadmill',dist:1.7,dur:11,source:'garmin',ext:'test:nt'})});
    eq(await sum(),{n:1,dur:11,dist:1.7,week:1},'the watch alone');
  });
  eq(P.errors||[],[],'page errors');
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
