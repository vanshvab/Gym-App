/* "The machine is taken": swapping a movement mid-workout.

   Run on the real catalogue and the real lifter fixture, never on rows made
   up for the test. Three layers:
     1. the rules, as a property over EVERY movement in the catalogue: each
        candidate is checked against the rule written out again here, from
        the definition, not read off what swapCandidates returns;
     2. the promise the screen makes — "the volume still lands on the same
        muscles" — checked with the app's own volume count (volumeOf), the
        same function the progress screen and MEV/MRV verdicts use;
     3. the Worker route: a body that is not a list of catalogue ids is 400
        before a cent is spent, and a reply that names a movement it was not
        offered, or carries a figure, never reaches the screen.
   The end-to-end half (tap, swap, finish, reload) runs through test/probe.js.

     node test/swap.test.js                                                  */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/coach.js','domain/explain.js','domain/swap.js','domain/recovery.js'];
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

let pass=0,fail=0;
const T=[];
function t(n,f){T.push([n,f])}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

(async()=>{
const W=await import(path.join(__dirname,'..','worker','ai-coach.js'));
const A=boot();
const ex=id=>A.CAT.find(e=>e.id===id);
const key=e=>e.pri.slice().sort().join('|');
const base=e=>e.varOf||e.id;

/* ---------- 1. the rules, over the whole catalogue ---------- */
t('every candidate of every movement obeys the rule as written',()=>{
  let checked=0;
  A.CAT.forEach(e=>{
    if(!e.pri||!e.pri.length)return;
    const c=A.swapCandidates(e.id);
    ok(c.length<=8,e.id+': more than the pool');
    const exact=A.CAT.filter(x=>x.id!==e.id&&x.t===e.t&&x.pri&&x.pri.length&&key(x)===key(e)&&!(base(x)===base(e)&&x.eq===e.eq));
    c.forEach(k=>{
      const x=ex(k.id); checked++;
      ok(x,e.id+' offered '+k.id+' which is not in the catalogue');
      ok(x.id!==e.id,e.id+' offered itself');
      ok(x.t===e.t,e.id+' ('+e.t+') offered '+x.id+' ('+x.t+')');
      ok(!(base(x)===base(e)&&x.eq===e.eq),e.id+' offered '+x.id+' — the same movement on the same equipment, which is the busy one');
      if(key(x)!==key(e)){
        ok(x.pri.indexOf(e.pri[0])>=0,e.id+' offered '+x.id+' which does not even train '+e.pri[0]);
        ok(exact.length<3,e.id+' reached for a partial match while '+exact.length+' exact ones exist');
      }
    });
  });
  ok(checked>300,'the property looked at only '+checked+' candidates');
});
t('a leg press, its machine taken, gets other quad compounds and never a leg extension',()=>{
  /* Worked out by hand from catalog.js: the leg press is quads, helpers
     glutes and adductors, squat family, lengthened grade 1. The hack squat
     and the belt squat match on all four — the highest score the rule can
     give, 2 + 2 + 2 x 2/2 = 6 — and are staples listed near the top of the
     catalogue, so both must be offered. Since 14 Dec the back squat matches
     on all four as well (its hamstrings went, its adductors came: sources.md
     S20), so it is offered too. */
  const c=A.swapCandidates('s_leg_press').map(x=>x.id);
  ok(c.includes('s_hack_squat')&&c.includes('s_belt_squat')&&c.includes('s_back_squat'),'missing the closest ones: '+c);
  ok(!c.includes('s_leg_extension'),'an isolation offered for a compound');
});
t('a stand-in with the same helpers ranks above one that brings a muscle the original never asked for',()=>{
  /* By hand from catalog.js: the box squat is quads with one helper, glutes; it is in no stretch
     family and has no lengthened grade, so only the shared-helper term scores. The Bulgarian split
     squat (quads, glutes) shares 1 of 1: 2 x 1/1 = 2. The back squat (quads, glutes, adductors)
     shares 1 of 2: 2 x 1/2 = 1. The back squat is listed first in the catalogue, so only the helper
     term can put the split squat ahead of it. */
  const c=A.swapCandidates('s_box_squat',{max:400}).map(x=>x.id);
  ok(c.includes('s_bulgarian_split_squat')&&c.includes('s_back_squat'),'ASSUMPTION BROKEN: both are candidates for a box squat: '+c.slice(0,12));
  ok(c.indexOf('s_bulgarian_split_squat')<c.indexOf('s_back_squat'),'the back squat, with its extra helper, ranked above the split squat: '+c.slice(0,12));
});
t('a lat pulldown is not replaced by its own grip variation on the same machine',()=>{
  const c=A.swapCandidates('s_lat_pulldown').map(x=>x.id);
  ['s_wide_grip_lat_pulldown','s_close_grip_lat_pulldown','s_neutral_grip_lat_pulldown']
    .forEach(v=>ok(!c.includes(v),v+' is the same cable station'));
  ok(c.length>=3,'nothing left to do instead: '+c);
});
t('what is already in the workout and what the gym does not have are left out',()=>{
  const all=A.swapCandidates('s_leg_press').map(x=>x.id);
  const c=A.swapCandidates('s_leg_press',{taken:['s_hack_squat']}).map(x=>x.id);
  ok(all.includes('s_hack_squat')&&!c.includes('s_hack_squat'),'the hack squat already in the session was offered again');
  A.gymEdit().eq.barbell=false;
  ok(!A.swapCandidates('s_leg_press').some(x=>ex(x.id).eq==='barbell'),'a barbell offered to a gym without one');
  A.gymEdit().eq.barbell=true;
});
t('each candidate says why, in the rules\' words',()=>{
  A.swapCandidates('s_bench_press').forEach(c=>{
    ok(c.why[0]==='same'||c.why[0]==='part','first reason is the muscles');
    ok(A.swapWhyKeys(c.why).length===c.why.length&&A.swapWhyKeys(c.why).every(k=>/^swap\.why[A-Z]/.test(k)),'a code with no words');
  });
});

/* ---------- 2. the volume promise ---------- */
t('for every movement, an exact candidate puts the same sets on the same muscles',()=>{
  let n=0;
  A.CAT.forEach(e=>{
    if(!e.pri||!e.pri.length||A.exTrack(e)==='dist')return;
    A.swapCandidates(e.id).filter(c=>c.why[0]==='same').forEach(c=>{
      const sets=[{w:50,reps:10,done:true},{w:50,reps:10,done:true},{w:50,reps:9,done:true}];
      const v1=A.volumeOf([{entries:[{exId:e.id,sets}]}]).dir, v2=A.volumeOf([{entries:[{exId:c.id,sets}]}]).dir;
      /* Key order is not part of the claim: a close-grip bench lists the triceps first, a dip the chest (S24). */
      const so=o=>{const r={};Object.keys(o).sort().forEach(k=>r[k]=o[k]);return r};
      is(so(v2),so(v1),e.id+' → '+c.id+' moved direct volume');
      n++;
    });
  });
  ok(n>200,'only '+n+' pairs checked');
});

/* ---------- the draft, on the real fixture ---------- */
function freshDraft(){
  A.seedDemo();
  const m=A.ST.mesos.find(x=>x.active);
  const entries=m.days[0].slots.map((sl,si)=>({exId:sl.exId,src:si,rest:150,note:'',hint:null,ss:null,
    sets:[1,2,3].map(()=>({w:80,reps:'',rir:'',done:false,warm:false})),
    tgt:{w:80,reps:10,rir:A.targetRIR(m,4,sl.exId),lo:sl.repLow,hi:sl.repHigh}}));
  A.ST.draft={id:'d',date:A.today(),started:Date.now(),mesoId:m.id,week:4,dayIdx:0,fb:{},entries,plan:A.planSnapshot(entries),fin:{}};
  return A.ST.draft;
}
t('a swap keeps the number of sets, the rep range and the week\'s RIR, and records what it replaced',()=>{
  const d=freshDraft(), en=d.entries[0], m=A.ST.mesos.find(x=>x.active);
  is(en.exId,'s_bench_press','the fixture changed: day 1 opens with the bench press');
  const lo=en.tgt.lo, hi=en.tgt.hi;
  is(A.draftSwap(d,0,'s_dumbbell_bench_press'),0);
  is(en.exId,'s_dumbbell_bench_press');
  is(en.sets.length,3,'sets were lost');
  is([en.tgt.lo,en.tgt.hi],[lo,hi],'the rep range moved');
  is(en.tgt.rir,A.targetRIR(m,4,'s_dumbbell_bench_press'),'not the week\'s RIR');
  is(en.was,'s_bench_press','the history would not know it was a swap');
  A.draftSwap(d,0,'s_machine_chest_press');
  is(en.was,'s_bench_press','a second swap forgot the original');
  A.draftSwap(d,0,'s_bench_press');
  is(en.was,null,'swapping back still reads as a swap');
  ok('was' in en,'cleared by deleting the field, which cannot travel between devices');
});
t('asked to keep them, sets already done stay with the movement they were done on',()=>{
  const d=freshDraft(), en=d.entries[0];
  en.sets[0].done=true; en.sets[0].reps=8;
  const at=A.draftSwap(d,0,'s_dumbbell_bench_press','keep');
  is(at,1,'the new movement is not right after the old one');
  is(d.entries[0].exId,'s_bench_press'); is(d.entries[0].sets.length,1); ok(d.entries[0].sets[0].done);
  is(d.entries[1].exId,'s_dumbbell_bench_press'); is(d.entries[1].sets.length,2);
  ok(d.entries[1].sets.every(s=>!s.done),'a done set moved to a movement it was not done on');
  is(d.entries[1].was,'s_bench_press');
});
/* Ivan, 7 Dec: "I press swap and it makes a new one, and leaves the old one
   with its progress". A swap is in place unless he chose to keep the done
   sets under the old name: the same number of movements, the new one where
   the old one was, every set with it — those done stay done as he typed them. */
t('a swap with sets already done is in place: no second movement, the done sets go with it',()=>{
  const d=freshDraft(), n=d.entries.length, en=d.entries[0];
  en.sets[0].done=true; en.sets[0].reps=8; en.sets[0].warm=true;
  en.sets[1].done=true; en.sets[1].reps=9;
  is(A.draftSwap(d,0,'s_dumbbell_bench_press'),0,'not in place');
  is(d.entries.length,n,'a movement was added');
  is(d.entries[0].exId,'s_dumbbell_bench_press');
  is(d.entries[0].was,'s_bench_press');
  is(d.entries[0].sets.length,3,'sets were lost');
  is(d.entries[0].sets.map(s=>[!!s.done,s.reps,!!s.warm]),[[true,8,true],[true,9,false],[false,'',false]],'the done sets changed');
  is(d.entries[1].exId!=='s_dumbbell_bench_press',true,'the new movement is also after the old one');
});
t('the finished session keeps the mark, and the plan sees a swap',()=>{
  const d=freshDraft();
  A.draftSwap(d,0,'s_dumbbell_bench_press');
  ok(A.routineChanges(d).some(c=>c.t==='swap'&&c.from==='s_bench_press'&&c.to==='s_dumbbell_bench_press'),'the plan does not see the swap');
  d.entries[0].sets.forEach(s=>{s.done=true;s.reps=10;s.rir=2});
  const r=A.commitSession(d,{now:Date.now()});
  ok(r,'the session was not saved');
  const s=A.ST.sessions.find(x=>x.id==='d');
  is(s.entries[0].was,'s_bench_press','the history lost the mark');
});
/* Ivan, 15 Dec: he logged incline bench, did flat, swapped the exercise — and
   «то, що я заповнюю, воно просто стирає». In place (a correction) a weight he
   typed and has not ticked stays; a weight the logger suggested (s.as.w) or an
   empty one takes the new movement's suggestion. A real substitution ('keep')
   still takes the suggestion: load does not carry between movements. */
const sugFor=(d,id)=>{const m=A.ST.mesos.find(x=>x.id===d.mesoId),en=d.entries[0];
  return A.suggestLoad(id,m,d.week,{dayIdx:d.dayIdx,lo:en.tgt.lo,hi:en.tgt.hi,rec:en.rec})};
t('a weight typed before swapping the exercise was replaced by the suggestion',()=>{
  const d=freshDraft(), en=d.entries[0], to='s_incline_dumbbell_press';
  const sg=sugFor(d,to); ok(sg&&sg.w>0&&sg.w!==77.5,'the fixture gives no distinct suggestion for '+to+': '+JSON.stringify(sg));
  en.sets[0].done=true; en.sets[0].reps=8;
  en.sets[1].w=77.5; en.sets[1].reps=8; en.sets[1].as={w:false,reps:false};   // typed, not ticked
  en.sets[2].w=80; en.sets[2].as={w:true,reps:false};                          // the logger's suggestion
  is(A.draftSwap(d,0,to,'all'),0);
  is(en.sets[0].w,80,'a done set changed');
  is([en.sets[1].w,en.sets[1].reps,!!en.sets[1].done],[77.5,8,false],'the typed weight was replaced');
  is(en.sets[1].as.w,false,'the typed weight is drawn as a suggestion');
  is([en.sets[2].w,en.sets[2].as.w],[sg.w,true],'a suggested weight was kept from the old movement');
});
t('with no set done, a typed weight survives the swap too; an empty one takes the suggestion',()=>{
  const d=freshDraft(), en=d.entries[0], to='s_incline_dumbbell_press', sg=sugFor(d,to);
  en.sets[0].w=70; en.sets[0].as={w:false,reps:false};
  en.sets[1].w=''; en.sets[1].as={w:false,reps:false};
  is(A.draftSwap(d,0,to),0);
  is(en.sets[0].w,70,'the typed weight was replaced');
  is(en.sets[1].w,sg.w,'an empty weight did not take the suggestion');
});
t('a real substitution ("keep what\'s done") gives the new movement the suggestion, not the old typed weight',()=>{
  const d=freshDraft(), en=d.entries[0], to='s_incline_dumbbell_press', sg=sugFor(d,to);
  en.sets[0].done=true; en.sets[0].reps=8;
  en.sets[1].w=77.5; en.sets[1].as={w:false,reps:false};
  const at=A.draftSwap(d,0,to,'keep');
  is(d.entries[at].sets.map(s=>s.w),[sg.w,sg.w],'the old movement\'s weight was carried to a different movement');
});
/* Ivan, 15 Dec: «якщо я… виконав жим штанги на лаві, а у мене жим гантелей…
   натискаю не та вправа… замінюю, і всі підходи повинні перенестися туди».
   "Logged the wrong exercise" is a correction: every set moves in place, the
   done ones exactly as logged; it is not a swap, so no "instead of" mark. Any
   other reason with sets done keeps them where they were done, with no
   question asked (the two-option sheet went: «Навіщо мені 2 варіанти?»). */
t('a bench press logged as the wrong exercise lost its done sets when replaced',()=>{
  const d=freshDraft(), n=d.entries.length, en=d.entries[0], to='s_dumbbell_bench_press';
  is(en.exId,'s_bench_press','the fixture changed: day 1 opens with the bench press');
  en.sets[0].done=true; en.sets[0].w=80; en.sets[0].reps=8; en.sets[0].rir=2;
  en.sets[1].done=true; en.sets[1].w=82.5; en.sets[1].reps=7; en.sets[1].rir=1;
  en.sets[2].w=77.5; en.sets[2].as={w:false,reps:false};                       // typed, not ticked
  const how=A.swapHow(en,'wrong');
  is(how,'wrong','the reason did not decide a correction');
  is(A.draftSwap(d,0,to,how),0,'not in place');
  is(d.entries.length,n,'a movement was added');
  is(d.entries[0].exId,to);
  is(d.entries[0].sets.map(s=>[!!s.done,s.w,s.reps,s.rir]),[[true,80,8,2],[true,82.5,7,1],[false,77.5,'','']],'the sets did not move as logged');
  ok(d.entries.slice(1).every(e=>e.exId!=='s_bench_press'||e.sets.every(s=>!s.done)),'the done sets stayed under the bench press');
  is(d.entries[0].was,null,'a corrected log reads as a swap ("instead of")');
});
t('a wrong log corrected after a real swap keeps the slot\'s planned movement as the mark',()=>{
  const d=freshDraft(), en=d.entries[0];
  A.draftSwap(d,0,'s_machine_chest_press');                     // a real swap, nothing done
  is(en.was,'s_bench_press');
  en.sets[0].done=true; en.sets[0].reps=8;
  is(A.draftSwap(d,0,'s_dumbbell_bench_press',A.swapHow(en,'wrong')),0);
  is(en.was,'s_bench_press','the correction lost what the plan had');
  is(A.draftSwap(d,0,'s_bench_press',A.swapHow(en,'wrong')),0);
  is(en.was,null,'corrected back to the planned movement still reads as a swap');
});
t('the equipment is busy with sets done: they stay under the old movement, no question asked',()=>{
  const d=freshDraft(), n=d.entries.length, en=d.entries[0], to='s_dumbbell_bench_press';
  en.sets[0].done=true; en.sets[0].reps=8;
  const how=A.swapHow(en,'busy');
  is(how,'keep','busy with a done set did not keep it');
  is(A.draftSwap(d,0,to,how),1);
  is(d.entries.length,n+1);
  is([d.entries[0].exId,d.entries[0].sets.length,!!d.entries[0].sets[0].done],['s_bench_press',1,true]);
  is([d.entries[1].exId,d.entries[1].sets.length],[to,2]);
  ['later','gone','hurts','nofeel','plain'].forEach(k=>is(A.swapHow(en,k),'keep',k));
  const d2=freshDraft();
  ['busy','gone','hurts','nofeel','plain'].forEach(k=>is(A.swapHow(d2.entries[0],k),'all',k+' with nothing done is not in place'));
  is(A.swapHow(d2.entries[0],'wrong'),'wrong');
});
t('nothing happens for a movement that does not exist or is the same one',()=>{
  const d=freshDraft();
  is(A.draftSwap(d,0,'s_nope'),-1); is(A.draftSwap(d,0,'s_bench_press'),-1); is(A.draftSwap(d,99,'s_squat'),-1);
});

/* ---------- 3. the Worker ---------- */
const offer=()=>({from:'s_leg_press',lang:'uk',cands:[{id:'s_hack_squat',why:['same','family']},{id:'s_back_squat',why:['same','eq']},{id:'s_smith_machine_squat',why:['same','eq']}]});
t('a list of catalogue ids is accepted, and the app sends exactly that shape',()=>{
  ok(W.swapBody(offer()),'refused a good body');
  const c=A.swapCandidates('s_leg_press');
  ok(W.swapBody({from:'s_leg_press',lang:'uk',cands:c.map(x=>({id:x.id,why:x.why}))}),'the rules\' own output is refused by the Worker');
});
t('anything else is refused before it is paid for',()=>{
  const o=offer;
  const bad=[null,'x',{},Object.assign(o(),{from:''}),Object.assign(o(),{from:'Leg Press'}),Object.assign(o(),{lang:'ru'}),
    Object.assign(o(),{cands:[]}),Object.assign(o(),{cands:[o().cands[0]]}),Object.assign(o(),{cands:new Array(9).fill(0).map((_,i)=>({id:'s_x'+i,why:[]}))}),
    Object.assign(o(),{cands:[{id:'s_a',why:[]},{id:'s_a',why:[]}]}),Object.assign(o(),{cands:[{id:'s_leg_press',why:[]},{id:'s_b',why:[]}]}),
    Object.assign(o(),{cands:[{id:'s_a',why:['magic']},{id:'s_b',why:[]}]}),Object.assign(o(),{cands:[{id:'s_a',why:[],name:'Мій жим'},{id:'s_b',why:[]}]}),
    Object.assign(o(),{cands:[{id:'s_a',why:'same'},{id:'s_b',why:[]}]})];
  bad.forEach((b,i)=>ok(W.swapBody(b)===null,'case '+i+' slipped through'));
});
const d=W.swapBody(offer());
t('a reply in shape is the AI\'s order',()=>{
  const r=W.swapParse('{"pick":[{"id":"s_back_squat","why":"Вільна вага, ті самі квадрицепси"},{"id":"s_hack_squat","why":"Найближчий рух"},{"id":"s_smith_machine_squat","why":"Стабільна траєкторія"}]}',d);
  is(r.map(x=>x.id),['s_back_squat','s_hack_squat','s_smith_machine_squat']);
});
t('a movement not offered, a repeat, a figure, or too few is refused',()=>{
  const p=(a)=>JSON.stringify({pick:a});
  const good=[{id:'s_back_squat',why:'Добре'},{id:'s_hack_squat',why:'Добре'},{id:'s_smith_machine_squat',why:'Добре'}];
  ok(!W.swapParse(p([{id:'s_leg_extension',why:'x'}].concat(good.slice(1))),d),'an exercise it was not offered');
  ok(!W.swapParse(p([good[0],good[0],good[1]]),d),'a repeat');
  ok(!W.swapParse(p([{id:'s_back_squat',why:'Роби 4 сети'}].concat(good.slice(1))),d),'a figure');
  ok(!W.swapParse(p(good.slice(0,2)),d),'two of three when three were offered');
  ok(!W.swapParse(p([{id:'s_back_squat',why:'слово '.repeat(15)}].concat(good.slice(1))),d),'too long');
  ok(!W.swapParse('Back squat is best',d),'not JSON');
});
function dep(reply){
  const calls=[];
  return{calls,aiProviders:env=>env.on?['claude']:[],aiHash:async s=>'h'+s.length,
    json:(o,st)=>({status:st||200,body:o}),bad:(m,st)=>({status:st||400,body:{error:m}}),
    aiAsk:async(env,me,kind,prompt,opt)=>{calls.push({kind,prompt,opt});return reply}};
}
t('the route: 400 without spending, {off} without a key, {off:shape} for a bad reply that is also kept out of the cache',async()=>{
  let D=dep({text:'{}'});
  is((await W.swapRoute({on:1},{id:'u'},{from:'x'},D)).status,400); is(D.calls.length,0);
  D=dep({text:'{}'});
  is((await W.swapRoute({},{id:'u'},offer(),D)).body,{off:true,reason:'unset'}); is(D.calls.length,0);
  const badTxt='{"pick":[{"id":"s_leg_extension","why":"x"}]}';
  D=dep({text:badTxt});
  is((await W.swapRoute({on:1},{id:'u'},offer(),D)).body,{off:true,reason:'shape'});
  is(D.calls[0].kind,'swap'); ok(D.calls[0].opt.valid(badTxt)===false,'a refused reply would be cached');
  ok(/s_hack_squat/.test(D.calls[0].prompt)&&!/Мій/.test(D.calls[0].prompt),'the prompt carries ids only');
});

for(const [n,f] of T){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}

/* ---------- end to end, in the running app ---------- */
let P=null;
try{P=await require('./probe.js').boot({lang:'uk',seed:'lifter'})}catch(e){console.log('FAIL boot: '+e.message);fail++}
if(!P)console.log('SKIP end-to-end: playwright is not installed here');
else{
  const e2e=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
  await P.page.evaluate(()=>{beginDay(ST.mesos.find(m=>m.active),0,4)});
  await P.screen("",'.exhead[data-ei="0"]');
  await e2e('the swap button on the workout opens a screen of its own, not a popup',async()=>{
    await P.page.click('.exhead[data-ei="0"] button[onclick^="go(\'swap\'"]');
    await P.page.waitForTimeout(150);
    ok(!(await P.page.$('#swlist')),'the list came before the reason was asked');
    ok(await P.page.$('[onclick="swapWhy(\'busy\')"]'),'the reasons are not on the screen');
    await P.page.click('[onclick="swapWhy(\'plain\')"]');
    await P.page.waitForTimeout(150);
    ok(await P.page.$('#swlist .k-row'),'no candidate rows');
    ok(!(await P.page.$('#scrim.on, #scrim .sheetc')),'a sheet is open over the swap screen');
    is(await P.value("NAV[NAV.length-1].screen"),'swap');
  });
  await e2e('signed out the list is the rules\', with the line that says so',async()=>{
    ok(await P.says('#swsrc','правилами','rules'),'the source line does not say the rules picked these');
    const first=await P.value("SWAP_UI.rule[0].id");
    is(first,await P.value("swapCandidates('s_bench_press',{taken:ST.draft.entries.map(x=>x.exId)})[0].id"));
  });
  await e2e('tapping a candidate swaps it in and returns to the workout',async()=>{
    const id=await P.value("SWAP_UI.rule[0].id"), n=await P.value("ST.draft.entries[0].sets.length");
    await P.page.click('#swlist .k-row');
    await P.page.waitForTimeout(150);
    is(await P.value("NAV[NAV.length-1].screen"),'log');
    is(await P.value("ST.draft.entries[0].exId"),id);
    is(await P.value("ST.draft.entries[0].sets.length"),n,'sets lost on the way');
    ok(await P.page.$('.exwas'),'the workout does not say what it replaced');
  });
  await e2e('the swap survives closing and reopening the app',async()=>{
    const before=await P.value("JSON.stringify({id:ST.draft.entries[0].exId,was:ST.draft.entries[0].was})");
    await P.page.reload({waitUntil:'load'}); await P.page.waitForTimeout(700);
    is(await P.value("JSON.stringify({id:ST.draft.entries[0].exId,was:ST.draft.entries[0].was})"),before);
  });
  await e2e('with the AI answering, its order replaces the rows in place, without moving them',async()=>{
    await P.page.evaluate(()=>{CL().token='t';CL().user={id:'u'};SWAP_UI.ei=-1;
      window.__ask=null;window.api=async(p,o)=>{window.__ask=o.body;await new Promise(r=>setTimeout(r,300));
        const c=o.body.cands;return{pick:[{id:c[2].id,why:'Вільна вага на ті самі м’язи'},{id:c[0].id,why:'Найближчий рух'},{id:c[1].id,why:'Знайома вправа'}]}}});
    await P.page.evaluate(()=>{NAV.push({screen:'swap',params:{ei:1}});render()});
    await P.page.waitForTimeout(80);
    await P.page.click('[onclick="swapWhy(\'plain\')"]');
    await P.page.waitForTimeout(80);
    const box0=await P.page.$eval('#swlist',e=>{const r=e.getBoundingClientRect();return[r.top,r.height]});
    await P.page.waitForTimeout(500);
    const box1=await P.page.$eval('#swlist',e=>{const r=e.getBoundingClientRect();return[r.top,r.height]});
    const sent=await P.value('window.__ask');
    ok(sent&&sent.cands.every(c=>/^s_/.test(c.id)),'something other than catalogue ids went out');
    ok(await P.says('#swsrc','AI','AI'),'the source line still says rules');
    is(box1[0],box0[0],'the list moved'); ok(box1[1]<=box0[1],'the list grew when the answer came');
  });
  await e2e('the swap screen draws without errors',async()=>ok(P.clean(),P.errors.join(' ; ')));
  await P.close();
}
console.log('');
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
})();
