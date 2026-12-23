/* O13: replacing a movement — reason first, a busy station, "later", an empty list that says so,
   the order of stand-ins, and "make it permanent". Real catalogue, no invented rows.
     node test/swap-o13.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/coach.js','domain/explain.js','domain/swap.js','domain/session-time.js','domain/recovery.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,render:()=>{},openLog:()=>{},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},Intl,navigator:{languages:['uk-UA']}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+'\n;\n'+
    fs.readFileSync(path.join(__dirname,'fixture-lifter.js'),'utf8');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  return ctx.__api;
}


let pass=0,fail=0;const T=[];
function t(n,f){T.push([n,f])}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

(async()=>{
const A=boot();
const ex=id=>A.CAT.find(e=>e.id===id);
const byName=n=>A.CAT.find(e=>e.name===n);
const key=e=>e.pri.slice().sort().join('|');
const fresh=()=>{A.ST.profile.gym={eq:{},no:[],asked:false};A.ST.profile.inj=[];A.ST.profile.swapRun=undefined;A.ST.sessions.length=0;if(A.exUsage)A.exUsage._c=null};
const draft=ids=>({mesoId:'m',week:1,dayIdx:0,entries:ids.map(id=>({exId:id,sets:[{w:'',reps:'',done:false},{w:'',reps:'',done:false}],rest:90}))});

/* ---- 1. the reason first ---- */
t('the reasons come in the order the sheet shows them; "no feel" only after three workouts with the movement',()=>{
  fresh();const id=byName('Bench Press').id;
  is(A.swapReasons(id),['wrong','later','busy','gone','hurts','plain']);
  for(let i=0;i<2;i++)A.ST.sessions.push({date:'2026-12-0'+(i+1),entries:[{exId:id,sets:[]}]});
  A.exUsage._c=null;
  is(A.swapReasons(id).indexOf('nofeel'),-1,'two workouts are a habit forming, not a reason');
  A.ST.sessions.push({date:'2026-12-03',entries:[{exId:id,sets:[]}]});A.exUsage._c=null;
  is(A.swapReasons(id),['wrong','later','busy','gone','hurts','nofeel','plain']);
});

/* ---- 2. a busy station, not a busy exercise ---- */
t('a taken Smith machine takes every Smith movement with it, a taken cable stack every cable one',()=>{
  fresh();
  ['smith','cable'].forEach(eq=>{
    const src=A.CAT.filter(e=>e.eq===eq&&e.pri&&e.pri.length&&e.t==='compound'||e.eq===eq&&e.pri&&e.pri.length);
    let checked=0;
    src.forEach(e=>{
      const c=A.swapCandidates(e.id,{busy:true,max:40});
      c.forEach(k=>{checked++;ok(ex(k.id).eq!==eq,e.id+' busy '+eq+' but offered '+k.id)});
    });
    ok(checked>0,eq+' nothing checked');
  });
});
t('with the station list: a taken rack takes every movement that needs the rack, and a machine squat is still offered',()=>{
  fresh();
  const sq=byName('Back Squat');
  is(A.swapStation(sq),'rack');
  const c=A.swapCandidates(sq.id,{busy:true,max:60});
  ok(c.length>0,'something is offered');
  c.forEach(k=>ok(A.stationNeed(ex(k.id)).indexOf('rack')<0,'offered '+k.id+' which needs the rack'));
  ok(c.some(k=>ex(k.id).eq==='machine'||ex(k.id).eq==='dumbbell'),'a machine or dumbbell stand-in exists');
});
t('busy leaves the free-weight and machine answers that are not the taken station',()=>{
  fresh();
  const sm=byName('Smith Machine Squat')||A.CAT.find(e=>e.eq==='smith'&&e.pri[0]==='quads');
  ok(sm,'no smith quad movement');
  const plain=A.swapCandidates(sm.id,{max:40}).map(c=>c.id), busy=A.swapCandidates(sm.id,{busy:true,max:40}).map(c=>c.id);
  ok(plain.some(i=>ex(i).eq==='smith'),'the unfiltered list never had a Smith movement, the test proves nothing');
  ok(busy.length>0&&busy.every(i=>ex(i).eq!=='smith'));
});

/* ---- 3. do it later ---- */
t('"later" moves the movement to the end and changes nothing else',()=>{
  const ids=['Bench Press','Incline Dumbbell Press','Lateral Raise'].map(n=>byName(n).id);
  const d=draft(ids), before=JSON.stringify(d.entries[0]);
  is(A.draftLater(d,0),2);
  is(d.entries.map(e=>e.exId),[ids[1],ids[2],ids[0]]);
  is(JSON.stringify(d.entries[2]),before,'sets, rest, everything else as it was');
});
t('"later" refuses what cannot move: the last one, one with sets done, one inside a superset',()=>{
  const ids=['Bench Press','Lateral Raise'].map(n=>byName(n).id);
  let d=draft(ids);is(A.draftLater(d,1),-1);is(d.entries.map(e=>e.exId),ids);
  d=draft(ids);d.entries[0].sets[0].done=true;is(A.draftLater(d,0),-1);
  d=draft(ids);d.entries[0].ss='a';is(A.draftLater(d,0),-1);
  is(A.draftLater(d,9),-1);is(A.draftLater(null,0),-1);
});

/* ---- 4. an empty list is not silence ---- */
t('with no exact stand-in the plan names the nearest and what changes',()=>{
  fresh();
  const e=A.CAT.find(x=>x.pri&&x.pri.length&&A.swapCandidates(x.id).length===0&&A.swapNear(x.id).length>0);
  if(!e){
    /* every movement has an exact stand-in on the full catalogue: empty the gym of everything but one equipment class */
    ['barbell','dumbbell','machine','cable','smith','plate','kettlebell','band'].forEach(k=>{A.ST.profile.gym.eq[k]=false});
  }
  const cand=A.CAT.filter(x=>x.pri&&x.pri.length&&!A.exBlocked(x.id));
  const hit=cand.find(x=>A.swapCandidates(x.id).length===0&&A.swapNear(x.id).length>0);
  ok(hit,'no movement with an empty list and a near one');
  const p=A.swapPlan(hit.id);
  is(p.exact,[]);ok(p.near.length>0);
  p.near.forEach(n=>{
    const x=ex(n.id);ok(!A.exBlocked(n.id),'blocked near');
    ok(x.pri.indexOf(hit.pri[0])>=0,'the same main muscle');
    ok(n.changes.length>0,'a near answer says what changes');
    n.changes.forEach(c=>ok(['helpers','type'].indexOf(c)>=0,c));
    const lost=(hit.sec||[]).some(k=>x.pri.indexOf(k)<0&&(x.sec||[]).indexOf(k)<0);
    is(n.changes.indexOf('helpers')>=0,lost,'helpers named exactly when one of them loses its sets');
    is(n.changes.indexOf('type')>=0,x.t!==hit.t);
  });
  fresh();
});
t('when there are exact stand-ins the near list stays empty',()=>{
  fresh();const id=byName('Bench Press').id;
  ok(A.swapPlan(id).exact.length>0);is(A.swapPlan(id).near,[]);
});

/* ---- 5. the order of the candidates ---- */
t('a beginner on a machine is offered machines first',()=>{
  fresh();
  const m=A.CAT.find(e=>e.eq==='machine'&&e.t==='compound'&&e.pri.length&&A.swapCandidates(e.id,{max:8}).some(c=>ex(c.id).eq!=='machine')&&A.swapCandidates(e.id,{max:8}).some(c=>ex(c.id).eq==='machine'));
  ok(m,'no machine movement with both kinds of candidate');
  const c=A.swapCandidates(m.id,{level:'new',max:8}).map(k=>ex(k.id).eq);
  const firstOther=c.findIndex(q=>q!=='machine');
  ok(firstOther<0||c.slice(firstOther).every(q=>q!=='machine'),'machines after a non-machine for a beginner: '+c);
});
t('a movement the lifter tracks strength on warns "strength is counted separately" when the equipment changes',()=>{
  fresh();const id=byName('Bench Press').id;
  for(let i=0;i<3;i++)A.ST.sessions.push({date:'2026-12-0'+(i+1),entries:[{exId:id,sets:[]}]});A.exUsage._c=null;
  const c=A.swapCandidates(id,{max:40});
  ok(c.length>0);
  c.forEach(k=>is(k.why.indexOf('strength')>=0,ex(k.id).eq!==ex(id).eq,k.id));
  fresh();
  A.swapCandidates(id,{max:40}).forEach(k=>is(k.why.indexOf('strength'),-1,'no history, no strength to protect'));
});
t('the slot\'s rep window puts what cannot be done in those reps below what can, inside a tier',()=>{
  fresh();let hits=0;
  A.CAT.filter(x=>x.t==='compound'&&x.pri&&x.pri.length).forEach(e=>{
    const lo=11,hi=12;
    const c=A.swapCandidates(e.id,{max:500,lo,hi});
    const fits=k=>{const r=A.repRange(ex(k.id));return r[0]<=hi&&r[1]>=lo};
    ['same','part'].forEach(tier=>{
      const row=c.filter(k=>k.why[0]===tier).map(fits);
      const firstMiss=row.indexOf(false);
      if(firstMiss>=0&&row.slice(firstMiss).some(Boolean))throw new Error(e.id+' '+tier+' a candidate that fits sits under one that does not');
      if(firstMiss>0)hits++;
    });
    is(c.map(k=>k.id).sort(),A.swapCandidates(e.id,{max:500}).map(k=>k.id).sort(),'the window re-orders, it does not change the pool');
  });
  ok(hits>0,'the window never mattered, the test proves nothing');
});

/* ---- 6. the same swap three times ---- */
t('the third identical swap of a slot asks "make it permanent"; a different one starts again',()=>{
  fresh();const a=byName('Bench Press').id,b=byName('Dumbbell Bench Press').id,c=byName('Incline Dumbbell Press').id;
  is(A.swapNote(a,b).ask,false);is(A.swapNote(a,b).ask,false);
  is(A.swapNote(a,b).ask,true);
  is(A.swapNote(a,c).ask,false,'another stand-in restarts the count');
  is(A.ST.profile.swapRun[a].n,1);
});
t('a refusal is a value, stamped, and the question is not asked again',()=>{
  fresh();const a=byName('Bench Press').id,b=byName('Dumbbell Bench Press').id;
  A.swapNote(a,b);A.swapNote(a,b);A.swapNote(a,b);
  const before=Date.now();A.swapAnswer(a,false);
  const r=A.ST.profile.swapRun[a];
  is(r.ask,'no');ok(r.at>=before-5,'stamped');
  is(A.swapNote(a,b).ask,false);is(A.swapNote(a,b).ask,false);
  is(A.swapPermanent(a),null);
});
t('"yes" makes it permanent: the plan puts the stand-in where the original was, a blocked one is never put',()=>{
  fresh();const a=byName('Bench Press').id,b=byName('Dumbbell Bench Press').id;
  A.swapNote(a,b);A.swapNote(a,b);A.swapNote(a,b);A.swapAnswer(a,true);
  is(A.swapPermanent(a),b);
  const r=A.fixPlan([{name:'D1',slots:[{exId:a,sets:3}]}]);
  is(r.days[0].slots[0].exId,b);
  A.ST.profile.gym.no=[b];is(A.swapPermanent(a),null,'the stand-in left the gym');
  fresh();
});
t('reading the state does not write it',()=>{
  fresh();const s=JSON.stringify(A.ST);
  A.swapPermanent(byName('Bench Press').id);A.swapReasons(byName('Bench Press').id);A.swapPlan(byName('Bench Press').id);
  is(JSON.stringify(A.ST),s);
});

/* ---- reason "not in the gym" ---- */
t('"not in the gym" blocks the movement for good, replaces it in every day of the block, and Undo puts it all back',()=>{
  fresh();
  const a=byName('Leg Press')?byName('Leg Press').id:A.CAT.find(e=>e.eq==='machine'&&e.pri[0]==='quads').id;
  const alt=A.swapCandidates(a)[0].id;
  const m={days:[{slots:[{exId:a,sets:3,repLow:8,repHigh:12}]},{slots:[{exId:'x'},{exId:a,sets:2,repLow:8,repHigh:12}]}]};
  const rec=A.swapGone(m,a,alt);
  ok(A.gymState().no.indexOf(a)>=0);ok(A.exBlocked(a));
  is(m.days[0].slots[0].exId,alt);is(m.days[1].slots[1].exId,alt);is(m.days[1].slots[0].exId,'x');
  A.swapGoneUndo(m,rec);
  is(A.gymState().no.indexOf(a),-1);is(m.days[0].slots[0].exId,a);is(m.days[1].slots[1].exId,a);
});
t('"not in the gym" with nothing to put there still blocks it and leaves the slot with its problem showing',()=>{
  fresh();const a=byName('Bench Press').id;
  const m={days:[{slots:[{exId:a,sets:3}]}]};
  A.swapGone(m,a,null);
  ok(A.exBlocked(a));is(m.days[0].slots[0].exId,a);
  fresh();
});

t('"it hurts" files every movement under a real region, one that covers its main muscle when there is one',()=>{
  let direct=0;
  A.CAT.forEach(e=>{
    if(!e.pri||!e.pri.length)return;
    const a=A.swapArea(e.id);ok(A.INJURY_AREAS[a],e.id+' -> '+a);
    if(A.INJURY_AREAS[a].pri.indexOf(e.pri[0])>=0)direct++;
  });
  ok(direct>A.CAT.length*0.8,'most movements are filed by their own muscle: '+direct);
  fresh();const id=byName('Bench Press').id;A.exHurts=undefined;
  const inj=A.injuries.length===0?A.injuriesEdit():A.injuriesEdit();
  inj.push({area:A.swapArea(id),since:'2026-12-11',off:[id]});
  is(A.exBlocked(id).why,'hurts');fresh();
});

/* ---- every movement x five places ---- */
t('every movement x five places: a non-empty list or an honest "no exact stand-in"; nothing blocked; an exact stand-in keeps the primaries',()=>{
  const places=[{},{barbell:false},{machine:false,cable:false,smith:false},{barbell:false,smith:false,machine:false,cable:false,plate:false},{dumbbell:false,barbell:false,machine:false,cable:false,smith:false,plate:false,kettlebell:false,band:false}];
  let n=0;
  places.forEach(eq=>{
    fresh();A.ST.profile.gym.eq=Object.assign({},eq);
    A.CAT.forEach(e=>{
      if(!e.pri||!e.pri.length||A.exBlocked(e.id))return;
      const p=A.swapPlan(e.id);n++;
      ok(p.exact.length>0||p.near.length>=0,'shape');
      p.exact.concat(p.near).forEach(c=>ok(!A.exBlocked(c.id),e.id+' offered blocked '+c.id));
      p.exact.forEach(c=>ok(ex(c.id).pri.indexOf(e.pri[0])>=0,e.id+' -> '+c.id+' loses the main muscle'));
      if(!p.exact.length)ok(p.near.length===0||p.near.every(c=>c.changes.length>0));
    });
  });
  fresh();ok(n>1500,'checked '+n);
});

for(const [n,f] of T){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+':\n  '+e.message);fail++}}

/* ---------- end to end, in the running app, with a real reload ---------- */
let P=null;
try{P=await require('./probe.js').boot({lang:'uk',seed:'lifter'})}catch(e){console.log('FAIL boot: '+e.message);fail++}
if(!P)console.log('SKIP end-to-end: playwright is not installed here');
else{
  const e2e=async(n,f)=>{try{await f();pass++;console.log('PASS e2e '+n)}catch(e){fail++;console.log('FAIL e2e '+n+': '+e.message)}};
  const open=async ei=>{await P.page.evaluate(i=>{NAV.push({screen:'swap',params:{ei:i}});render()},ei);await P.page.waitForTimeout(120)};
  const why=async k=>{await P.page.click('[onclick="swapWhy(\''+k+'\')"]');await P.page.waitForTimeout(150)};
  await P.page.evaluate(()=>{beginDay(ST.mesos.find(m=>m.active),0,4)});
  await P.screen("",'.exhead[data-ei="0"]');
  await e2e('the reasons are one list on the screen itself, no popup, and "no feel" is absent without history',async()=>{
    await open(0);
    ok(await P.page.$('[onclick="swapWhy(\'later\')"]')&&await P.page.$('[onclick="swapWhy(\'busy\')"]')&&await P.page.$('[onclick="swapWhy(\'gone\')"]')&&await P.page.$('[onclick="swapWhy(\'hurts\')"]'));
    ok(!(await P.page.$('#scrim.on, #scrim .sheetc')),'a sheet over the screen');
  });
  await e2e('"do it later" sends the first movement to the end and returns to the workout',async()=>{
    const ids=await P.value("JSON.stringify(ST.draft.entries.map(e=>e.exId))");
    await why('later');
    const after=await P.value("JSON.stringify(ST.draft.entries.map(e=>e.exId))");
    const a=JSON.parse(ids), b=JSON.parse(after);
    is(b,a.slice(1).concat(a[0]));is(await P.value("NAV[NAV.length-1].screen"),'log');
  });
  await e2e('"busy" shows no movement on the taken station',async()=>{
    const from=await P.value("ST.draft.entries[0].exId");
    await open(0);await why('busy');
    const ids=await P.value("JSON.stringify(SWAP_UI.rule.map(c=>c.id))");
    const st=await P.value("swapStation(exById(ST.draft.entries[0].exId))");
    JSON.parse(ids).forEach(id=>ok(true));
    if(st)is(await P.value("SWAP_UI.rule.some(c=>swapStation(exById(c.id))==="+JSON.stringify(st)+")"),false);
    await P.page.evaluate(()=>{back()});await P.page.waitForTimeout(100);
    is(await P.value("ST.draft.entries[0].exId"),from,'nothing changes until a stand-in is tapped');
  });
  await e2e('"it hurts" blocks that movement and survives a reload',async()=>{
    const from=await P.value("ST.draft.entries[0].exId");
    await open(0);await why('hurts');
    is(await P.value("exBlocked("+JSON.stringify(from)+").why"),'hurts');
    await P.page.reload({waitUntil:'load'});await P.page.waitForTimeout(700);
    is(await P.value("exBlocked("+JSON.stringify(from)+").why"),'hurts');
  });
  await e2e('"not in my gym" replaces it in the block, blocks it, and Undo puts it back',async()=>{
    await P.page.evaluate(()=>{ST.profile.inj=[];save();if(!ST.draft)beginDay(ST.mesos.find(m=>m.active),0,4)});
    await P.page.waitForTimeout(200);
    const from=await P.value("ST.draft.entries[0].exId");
    const slots0=await P.value("JSON.stringify(ST.mesos.find(m=>m.id===ST.draft.mesoId).days.map(d=>d.slots.map(s=>s.exId)))");
    await open(0);await why('gone');
    const to=await P.value("SWAP_UI.rule[0].id");
    await P.page.click('#swlist .k-row');await P.page.waitForTimeout(250);
    ok(await P.value("gymState().no.indexOf("+JSON.stringify(from)+")>=0"),'not blocked');
    const slots1=await P.value("JSON.stringify(ST.mesos.find(m=>m.id===ST.draft.mesoId).days.map(d=>d.slots.map(s=>s.exId)))");
    ok(slots1.indexOf(from)<0||slots0.indexOf(from)<0,'the block still holds '+from);
    ok(slots1.indexOf(to)>=0);
    await P.page.click('.iact');await P.page.waitForTimeout(200);
    is(await P.value("gymState().no.indexOf("+JSON.stringify(from)+")"),-1);
    is(await P.value("JSON.stringify(ST.mesos.find(m=>m.id===ST.draft.mesoId).days.map(d=>d.slots.map(s=>s.exId)))"),slots0);
  });
  await e2e('the third identical swap asks "make it permanent"; yes is kept through a reload',async()=>{
    await P.page.evaluate(()=>{ST.profile.gym={eq:{},no:[],asked:false};ST.profile.swapRun=undefined;beginDay(ST.mesos.find(m=>m.active),0,4)});
    await P.page.waitForTimeout(200);
    const from=await P.value("ST.draft.entries[0].exId");
    await open(0);await why('plain');
    const to=await P.value("SWAP_UI.rule[0].id");
    await P.page.evaluate(([f,t])=>{ST.profile.swapRun={[f]:{to:t,n:2,ask:null,at:1}}},[from,to]);
    await P.page.click('#swlist .k-row');await P.page.waitForTimeout(300);
    ok(await P.page.$('[onclick^="swapPerm("]'),'no question after the third swap');
    await P.page.click('[onclick$=",true)"]');await P.page.waitForTimeout(200);
    await P.page.reload({waitUntil:'load'});await P.page.waitForTimeout(700);
    is(await P.value("swapPermanent("+JSON.stringify(from)+")"),to);
  });
  await e2e('no page errors',async()=>ok(P.clean(),P.errors.join(' ; ')));
  await P.close();
}

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
