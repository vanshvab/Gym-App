/* A block drafted for the lifter.

   The rules are the judge of every draft, so the judge is what is tested
   hardest: as a property over every combination of the choices on the real
   catalogue (5 day counts × 4 session lengths × 3 goals × priorities), with
   each muscle's direct sets counted again here from the slots, not taken
   from draftCheck's own total. Then the AI's side, on drafts that break each
   rule on purpose, the Worker route, and the screen end to end with a reload
   and the hand-over to the plan builder.

     node test/draft.test.js                                                 */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-list.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/session-time.js','domain/coach.js','domain/explain.js','domain/swap.js','domain/weekly.js','domain/draft.js','domain/recovery.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,render:()=>{},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},LOC:()=>'uk-UA'};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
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
const W=await import(path.join(__dirname,'..','worker','ai-coach.js'));
const A=boot();
const ex=id=>A.CAT.find(e=>e.id===id)||A.ST.customEx.find(e=>e.id===id);
/* Direct sets per muscle, counted here from the slots. */
const direct=days=>{const o={};days.forEach(d=>d.slots.forEach(s=>ex(s.exId).pri.forEach(k=>o[k]=(o[k]||0)+s.sets)));return o};
const counted=k=>{const L=A.lm(k);return L&&!L.opt&&L.mev>0};

/* ---------- the judge, as a property ---------- */
t('every combination of choices gives a draft that keeps every rule',()=>{
  let n=0;
  const prios=[[],['chest'],['biceps'],['glutes','sdelt'],['quads','back']];
  for(const days of A.DRAFT_DAYS)for(const min of A.DRAFT_MIN)for(const goal of A.DRAFT_GOAL)for(const prio of prios){
    const inp={goal,days,min,level:'mid',prio}, r=A.draftRule(inp), tag=JSON.stringify(inp);
    is(r.days.length,days,tag+' days');
    const dir=direct(r.days);
    r.days.forEach(d=>{
      const seen={};
      d.slots.forEach(s=>{
        ok(ex(s.exId),tag+' unknown '+s.exId); ok(!A.exBlocked(s.exId),tag+' blocked '+s.exId);
        ok(!seen[s.exId],tag+' '+s.exId+' twice in a day'); seen[s.exId]=1;
        ok(s.sets>=1&&s.sets<=6,tag+' sets '+s.sets);
        ok(s.repLow>=4&&s.repHigh<=30&&s.repLow<=s.repHigh,tag+' reps '+s.repLow+'-'+s.repHigh);
      });
    });
    Object.keys(A.MUS).filter(counted).forEach(k=>{
      const L=A.lm(k), top=goal==='cut'?Math.min(L.mav,L.mrv):L.mrv, v=dir[k]||0;
      ok(v<=top,tag+' '+k+' '+v+' above its ceiling '+top);
      /* Under MEV only when the muscle has no slot, or every slot is full,
         and then it is said. */
      const slots=[];r.days.forEach(d=>d.slots.forEach(s=>{if(ex(s.exId).pri.indexOf(k)>=0)slots.push(s)}));
      /* The minutes may leave a muscle under MEV, and then the draft names it
         (T38: the plan never claims a volume the time cannot hold). */
      /* A priority holds the rest at maintenance by design (RP specialization):
         under MEV is then said once for all of them, and not below MV. */
      const zone=prio.length?(A.FOCUS[A.draftFocus(prio[0])]||{mus:[]}).mus:[];
      if(prio.length&&zone.indexOf(k)<0&&v>0&&v<L.mev&&r.flags.some(f=>f.key==='draft.flagMaint'&&f.mus.indexOf(k)>=0))return;
      if(v>0&&v<L.mev&&slots.some(s=>s.sets<6))ok(r.flags.some(f=>f.t==='Нижче MEV через час'&&f.mus.indexOf(k)>=0),tag+' '+k+' '+v+' under MEV '+L.mev+' with room to add, and nobody says it is the time');
      if(!v)ok(r.flags.some(f=>f.t==='Без прямих сетів'&&f.mus.indexOf(k)>=0),tag+' '+k+' has no sets and nobody says so');
    });
    /* Time: over the minutes only when it says so. The minutes are worked out
       here from the rule written in claude/time-rule-t38.md — 8 minutes, 6 a
       compound set, 3 an isolation set, 2 a superset one, a minute for each of two warm-up sets
       before a muscle's first compound — not read off session-time.js. */
    const dayMin=d=>{let m=8;const seen={};d.slots.forEach(sl=>{const e=ex(sl.exId);m+=sl.sets*(sl.ss?2:e.t==='compound'?6:3);
      if(e.t==='compound'&&!seen[e.pri[0]]){seen[e.pri[0]]=1;m+=2}});return m};
    if(r.days.some(d=>dayMin(d)>min+1e-9))ok(r.flags.some(f=>f.t==='Довше, ніж ти маєш, хвилин'),tag+' over time and silent');
    n++;
  }
  ok(n===300,'combinations checked: '+n);
});
t('the block a draft opens with is as long as the level asked for: new 6, intermediate 5, advanced 4',()=>{
  /* Algorithm audit A1, P1-4. What the lifter saw: whatever level was answered,
     the draft said "4 weeks of building, then a deload", and the run screen's
     recommendation by level never applied — it read ST.planDraft.level, a
     field the app never writes. The table is plan-list.js's (LEVEL_WEEKS,
     RP's 4–6 weeks: a newer lifter recovers between sessions faster and can
     climb longer, an advanced one meets fatigue sooner). The week is the real
     library's, drafted by the rules. */
  A.ST.learn={on:true,dec:{}};A.ST.draftIn=null;
  const r=A.draftRule({goal:'bulk',days:4,min:90,level:'mid',prio:[]});
  is(['new','mid','adv'].map(l=>A.draftPlan(r,{level:l}).weeks),[6,5,4],'draft weeks by level: ');
  is(['new','mid','adv'].map(l=>A.draftPlan(r,{level:l}).endRIR),[1,0,0],'and the last reserve: ');
  /* the level answered on the draft screen is the one the run screen reads */
  A.ST.draftIn=Object.assign(A.draftInputs(),{level:'new'});
  is(A.blockWeeksRec(r.days),{weeks:6,why:'level'},'run screen after answering "new": ');
  /* a length the lifter's own blocks showed and he accepted still comes first */
  A.ST.profile.goal='bulk';A.ST.learn={on:true,dec:{'weeks:gain':{choice:'accept',v:5,at:1}}};
  is(A.draftPlan(r,{level:'new'}).weeks,5,'an accepted learned length outranks the level: ');
  A.ST.learn={on:true,dec:{}};A.ST.draftIn=null;
});
t('a priority muscle: the rest of the week stays at maintenance, as the specialization is written',()=>{
  /* Algorithm audit A1, P1-2. What the lifter saw: "chest" as the priority on
     4 days and 90 minutes — the library's chest focus (programs.js, RP
     specialization: the chosen muscle between MEV and MAV, everything else at
     maintenance, at or above MV) — came back with back, side delts and calves
     raised to MEV, then 8 sets cut for time, biceps left at 4 — under the 6 the
     focus wrote and under its maintenance (MV 6). The written week fits the 90
     minutes (45–80 by the time model), so nothing should move. Expected: the
     week exactly as written, counted here from the real library. */
  const inp={goal:'bulk',days:4,min:90,level:'mid',prio:['chest']};
  const written=direct(A.programDays('uls','chest',4)), r=A.draftRule(inp), got=direct(r.days);
  /* biceps 8 since the volume review (Ivan, 14 Dec): the bases hold biceps at
     RP's maintenance, now 8 (S21). */
  is(written,{chest:14,back:6,sdelt:6,biceps:8,triceps:4,quads:6,hams:4,calves:4},'ASSUMPTION BROKEN: the written chest focus ');
  is(got,written,'the drafted week: ');
  /* every muscle outside the zone is at or above its maintenance (MV) */
  Object.keys(got).forEach(k=>{if(k!=='chest')ok(got[k]>=A.lm(k).mv,k+' '+got[k]+' under its MV '+A.lm(k).mv)});
  ok(r.flags.some(f=>f.key==='draft.flagMaint'),'the draft does not say the rest is held at maintenance');
});
t('a second priority the library cannot carry yet is said, not dropped in silence',()=>{
  /* Algorithm audit A1, P1-3: biceps and quads chosen; one focus at a time is
     written (two zones are T46), so the week is the arms focus and quads stay
     at maintenance. The draft has to say which one it did not prioritise. */
  const r=A.draftRule({goal:'bulk',days:4,min:90,level:'mid',prio:['biceps','quads']});
  const f=r.flags.find(x=>x.key==='draft.flagPrio2');
  ok(f&&f.mus&&f.mus.join()==='quads','no word that quads were not prioritised: '+JSON.stringify(r.flags));
  /* both in one zone: nothing to say */
  ok(!A.draftRule({goal:'bulk',days:4,min:90,level:'mid',prio:['biceps','triceps']}).flags.some(x=>x.key==='draft.flagPrio2'),'arms covers both');
});
t('a priority muscle gets more than it would without it',()=>{
  const a=direct(A.draftRule({goal:'bulk',days:4,min:75,level:'mid',prio:[]}).days).biceps||0;
  const b=direct(A.draftRule({goal:'bulk',days:4,min:75,level:'mid',prio:['biceps']}).days).biceps||0;
  ok(b>a,'biceps '+a+' → '+b);
});

/* ---------- an AI draft that breaks every rule ---------- */
t('the rules fix a draft that breaks them, and write down each fix',()=>{
  A.gymEdit().eq.barbell=false;
  const days=[
    {name:'Верх',slots:[{exId:'s_made_up_press',sets:3,repLow:8,repHigh:12},{exId:'s_bench_press',sets:9,repLow:2,repHigh:40},
      {exId:'s_lat_pulldown',sets:3,repLow:12,repHigh:8},{exId:'s_lat_pulldown',sets:3,repLow:8,repHigh:12}]},
    {name:'Низ',slots:[{exId:'s_leg_press',sets:6,repLow:8,repHigh:12},{exId:'s_hack_squat',sets:6,repLow:8,repHigh:12},{exId:'s_belt_squat',sets:6,repLow:8,repHigh:12}]},
    {name:'Верх 2',slots:[{exId:'s_cable_fly',sets:3,repLow:10,repHigh:15}]}];
  const r=A.draftCheck(days,{goal:'cut',days:4,min:60,level:'mid',prio:[]},{src:'ai'});
  A.gymEdit().eq.barbell=true;
  const has=t=>r.flags.some(f=>f.t===t);
  ok(has('Прибрано вправ, яких немає в каталозі або в твоєму залі'),'the invented id');
  ok(has('Замінено вправ під твій зал і стан'),'the barbell bench in a gym without a barbell');
  ok(has('Прибрано повтори вправи в одному дні'),'the lat pulldown twice');
  ok(has('Виправлено сети чи повтори поза межами'),'9 sets, 2–40 reps');
  ok(has('Перебудовано під кількість днів'),'three days for four');
  ok(has('Забрано сетів понад MAV — на сушці відновлення гірше'),'18 quad sets on a cut');
  is(r.days.length,4);
  const L=A.lm('quads'); ok((direct(r.days).quads||0)<=Math.min(L.mav,L.mrv),'quads still above MAV');
  ok(!r.days.some(d=>d.slots.some(s=>s.exId==='s_bench_press')),'the barbell is still there');
});
t('the pool is catalogue movements this gym allows, with each muscle\'s landmarks',()=>{
  A.gymEdit().eq.machine=false;
  const p=A.draftPool({});
  A.gymEdit().eq.machine=true;
  Object.keys(p).forEach(k=>{
    is(p[k].mev,A.lm(k).mev,k+' MEV');
    p[k].ex.forEach(id=>{const e=ex(id);ok(e&&A.CAT.indexOf(e)>=0,id+' not catalogue');ok(e.eq!=='machine',id+' is a machine')});
  });
  ok(Object.keys(p).length>=12,'a whole body cannot be built from '+Object.keys(p).length+' muscles');
  ok(W.draftBody(A.draftRequest({goal:'bulk',days:4,min:60,level:'mid',prio:['chest']},'uk')),'the Worker refuses what the app sends');
});

/* ---------- the Worker ---------- */
const req=()=>JSON.parse(JSON.stringify(A.draftRequest({goal:'bulk',days:3,min:60,level:'mid',prio:['chest']},'uk')));
t('anything that is not the choices and a pool is refused',()=>{
  const m=fn=>{const x=req();fn(x);return x};
  const bad=[null,{},m(x=>x.days=7),m(x=>x.days='4'),m(x=>x.min=500),m(x=>x.goal='shred'),m(x=>x.level='pro'),
    m(x=>x.prio=['chest','back','quads']),m(x=>x.prio=['Груди']),m(x=>x.prio=['neck_x']),m(x=>x.pool={}),
    m(x=>x.pool.chest.ex=['Мій жим']),m(x=>x.pool.chest.note='болить'),m(x=>x.pool.chest.mev=-1),m(x=>x.lang='ru')];
  bad.forEach((b,i)=>ok(W.draftBody(b)===null,'case '+i+' slipped through'));
});
const D=W.draftBody(req());
const pid=k=>D.pool[k].ex[0];
const goodDays=()=>[0,1,2].map(i=>({name:'День '+(i+1),slots:[{ex:pid('chest'),sets:3,lo:8,hi:12},{ex:pid('back'),sets:3,lo:8,hi:12}]}));
t('a week of pooled ids in bounds passes; anything else is refused',()=>{
  ok(W.draftParse(JSON.stringify({days:goodDays()}),D),'a clean week refused');
  const m=fn=>{const d=goodDays();fn(d);return JSON.stringify({days:d})};
  ok(!W.draftParse(m(d=>d.pop()),D),'two days for three');
  ok(!W.draftParse(m(d=>d[0].slots[0].ex='s_made_up'),D),'an id not in the pool');
  ok(!W.draftParse(m(d=>d[0].slots[0].sets=7),D),'7 sets');
  ok(!W.draftParse(m(d=>{d[0].slots[0].lo=12;d[0].slots[0].hi=8}),D),'low above high');
  ok(!W.draftParse(m(d=>d[0].slots.push(Object.assign({},d[0].slots[0]))),D),'the same id twice in a day');
  ok(!W.draftParse(m(d=>d[0].name='x'.repeat(31)),D),'a long name');
  ok(!W.draftParse('Push Pull Legs',D),'not JSON');
});
function dep(reply){
  const calls=[];
  return{calls,aiProviders:env=>env.on?['claude']:[],aiHash:async s=>'h',json:(o,s)=>({status:s||200,body:o}),
    bad:(m,s)=>({status:s||400,body:{error:m}}),aiAsk:async(env,me,kind,prompt,opt)=>{calls.push({kind,prompt,opt});return reply}};
}
t('the route: 400 before any call, {off} without a key, a refused reply kept out of the cache',async()=>{
  let Dp=dep({text:'{}'});
  is((await W.draftRoute({on:1},{id:'u'},{days:9},Dp)).status,400); is(Dp.calls.length,0);
  is((await W.draftRoute({},{id:'u'},req(),Dp)).body,{off:true,reason:'unset'}); is(Dp.calls.length,0);
  const badTxt=JSON.stringify({days:goodDays().slice(0,2)});
  Dp=dep({text:badTxt});
  is((await W.draftRoute({on:1},{id:'u'},req(),Dp)).body,{off:true,reason:'shape'});
  ok(Dp.calls[0].opt.valid(badTxt)===false,'a refused week would be cached');
  ok(/s_/.test(Dp.calls[0].prompt)&&/"mev"/.test(Dp.calls[0].prompt),'the prompt carries ids and landmarks');
  Dp=dep({text:JSON.stringify({days:goodDays()})});
  is((await W.draftRoute({on:1},{id:'u'},req(),Dp)).body.days.length,3);
});

for(const [n,f] of T){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}

/* ---------- end to end ---------- */
let P=null;
try{P=await require('./probe.js').boot({lang:'uk',seed:'none'})}catch(e){console.log('FAIL boot: '+e.message);fail++}
if(!P)console.log('SKIP end-to-end: playwright is not installed here');
else{
  const e2e=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
  await P.screen("TAB='train';NAV=[{screen:'how',params:{}},{screen:'lib',params:{}}]",'#libplan');
  await e2e('«Склади мені план» on the programs screen asks the goal and the days, then what the draft needs, each a screen of its own',async()=>{
    await P.page.click('#libplan'); await P.page.waitForTimeout(150);
    is(await P.value("NAV[NAV.length-1].screen"),'planAsk');
    for(const s of ['.fs-goal.g-muscle','.fs-row[onclick="lkAns(\'days\',3)"]']){await P.page.click(s);await P.page.waitForTimeout(400)}
    is(await P.value("NAV[NAV.length-1].screen"),'mesoDraft');is(await P.value("ST.draftIn.goal"),'bulk');
    ok(!(await P.page.$('#scrim .sheetc')),'a sheet is open');
  });
  await e2e('choices are taps, kept the moment they are made, and a draft appears from the rules',async()=>{
    await P.page.click('button[onclick^="draftPrio(\'biceps\'"]');
    await P.page.click('button[onclick="draftMake()"]'); await P.page.waitForTimeout(200);
    is(await P.value("ST.draftIn.days"),3);
    is(await P.value("ST.draftIn.res.days.length"),3);
    ok(await P.says('#dsrc','правилами','rules'),'it does not say the rules drafted it');
  });
  await e2e('the choices and the draft survive closing and reopening the app',async()=>{
    const before=await P.value("JSON.stringify({d:ST.draftIn.days,p:ST.draftIn.prio,n:ST.draftIn.res.days.length})");
    await P.page.reload({waitUntil:'load'}); await P.page.waitForTimeout(700);
    is(await P.value("JSON.stringify({d:ST.draftIn.days,p:ST.draftIn.prio,n:ST.draftIn.res.days.length})"),before);
  });
  await e2e('a single tap is kept by itself, with no draft made after it',async()=>{
    await P.page.evaluate(()=>{TAB='train';NAV=[{screen:'mesoDraft',params:{}}];render()});
    /* The button the screen draws for "Досвідчений", found by its handler. */
    const hit=await P.page.evaluate(()=>{const b=document.querySelector('button[onclick^="draftLevel(\'adv\'"]');if(b)b.click();return !!b});
    ok(hit,'no level button for "adv"');
    await P.page.waitForTimeout(100);
    await P.page.reload({waitUntil:'load'}); await P.page.waitForTimeout(700);
    is(await P.value("ST.draftIn.level"),'adv','the level chosen was lost on reload');
  });
  await e2e('with the AI answering, its week is judged by the rules before it is shown',async()=>{
    await P.page.evaluate(()=>{CL().token='t';CL().user={id:'u'};save();
      window.api=async(p,o)=>{const pool=o.body.pool,ids=Object.keys(pool).map(k=>pool[k].ex[0]);
        return{days:[0,1,2].map(i=>({name:'Все тіло '+(i+1),slots:ids.slice(0,6).map(id=>({ex:id,sets:6,lo:8,hi:12})).concat([{ex:'s_made_up',sets:3,lo:8,hi:12}])}))}};
      TAB='train';NAV=[{screen:'mesoDraft',params:{}}];render()});
    await P.page.click('button[onclick="draftMake()"]'); await P.page.waitForTimeout(500);
    is(await P.value("ST.draftIn.res.src"),'ai');
    ok(!(await P.value("ST.draftIn.res.days.some(d=>d.slots.some(s=>s.exId==='s_made_up'))")),'a made-up id reached the draft');
    ok(await P.page.$('button[onclick="draftFlags()"]'),'the fixes are not one tap away');
  });
  await e2e('"Відкрити в редакторі" hands the draft to the builder as a 4-week block',async()=>{
    await P.page.click('button[onclick="draftOpen()"]'); await P.page.waitForTimeout(200);
    is(await P.value("NAV[NAV.length-1].screen"),'mesoNew');
    is(await P.value("MB.days.length"),3); is(await P.value("MB.weeks"),4);
    is(await P.value("ST.mesos.length"),0,'something was started before the lifter said so');
  });
  await e2e('the screens draw without errors',async()=>ok(P.clean(),P.errors.join(' ; ')));
  await P.close();
}
console.log('');console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
})();
