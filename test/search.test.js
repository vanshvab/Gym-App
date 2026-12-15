/* Finding a movement, and narrowing the list.

   What a person types is not what the catalogue calls anything. They type
   the Russian word, the English word in Cyrillic letters, the gym's own
   slang, a plural, or the verb. Each of those was its own hole:

     «отжимания» found nothing at all, because the synonym table pointed at
       "видживан" while «віджимання» folds to "виджимання" — a pair that
       could never fire.
     «бенч» found Bench Dip, because "bench" is written in Latin letters in
       the alias and nothing turned the alphabet back.
     "benching" and "cable flies" found nothing: the stemmer took a plural
       and nothing else.
     "curls" found the band curl, because two movements fitted the word
       equally and the tie fell alphabetically.

   So this types what people type and insists the right movement comes back
   first. The cases are the point of the file; the count is not a target.   */
const fs=require('fs'),path=require('path'),vm=require('vm');
const D=path.join(__dirname,'..','public','js','domain');
const ctx={console,Math,Object,Array,String,Number,JSON,RegExp,parseInt,parseFloat,isNaN,Map,Set,Date};
vm.createContext(ctx);
['muscles.js','catalog.js','exercise-names.js','exercise-search.js'].forEach(f=>
  vm.runInContext(fs.readFileSync(path.join(D,f),'utf8'),ctx));
vm.runInContext('globalThis.allEx=function(){return CAT};'+
  'globalThis.exById=function(id){return CAT.find(function(e){return e.id===id})};'+
  'globalThis.__o={searchEx,filterEx,exMatchMus,exMatchEq,CAT,MUS,MUS_GROUPS,EQ_GROUPS,EQ_UK,SEARCH_SYN,musGroup,musGroupBy,eqGroupBy};',ctx);
const O=ctx.__o;

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);
  if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

function first(q){const r=O.searchEx(q,O.CAT);return r.length?r[0].id:null}
function within(q,id,n){const r=O.searchEx(q,O.CAT);const i=r.findIndex(e=>e.id===id);return i>=0&&i<n}

t('the word a Russian-speaking lifter types finds the lift',()=>{
  [['отжимания','s_push_up'],['приседания','s_back_squat'],['становая','s_deadlift'],
   ['подтягивания','s_pull_up'],['сгибание ног','s_lying_leg_curl'],
   ['разгибание ног','s_leg_extension'],['икры','s_standing_calf_raise'],
   ['жим лежа','s_bench_press'],['тяга штанги в наклоне','s_barbell_row'],
   ['ягодичный мост','s_hip_thrust'],['гиперэкстензия','s_back_extension']
  ].forEach(([q,id])=>ok(within(q,id,5),'"'+q+'" does not find it in the first five'));
});

t('an English word typed in Cyrillic letters finds the lift',()=>{
  /* No alias list can keep up with this: it is the same English word in the
     other alphabet, so the letters are turned back instead. */
  is(first('бенч'),'s_bench_press','«бенч» ');
  ok(within('дедлифт','s_deadlift',5),'«дедлифт» ');
  ok(within('скуллкрашер','s_skull_crusher',5),'«скуллкрашер» ');
});

t('gym slang finds the lift',()=>{
  [['бицуха','s_barbell_curl'],['черепушка','s_skull_crusher'],['латка','s_lat_pulldown'],
   ['разводка','s_lateral_raise'],['армейский жим','s_overhead_press'],['румынка','s_romanian_deadlift'],
   ['брусья','s_dip'],['молотки','s_hammer_curl'],['турник','s_pull_up']
  ].forEach(([q,id])=>ok(within(q,id,5),'"'+q+'" does not find it in the first five'));
});

t('English plurals and the verb for doing the lift',()=>{
  [['squats','s_back_squat'],['benching','s_bench_press'],['cable flies','s_cable_fly'],
   ['pull ups','s_pull_up'],['pushups','s_push_up'],['skull crushers','s_skull_crusher'],
   ['rdls','s_romanian_deadlift'],['hammer curls','s_hammer_curl'],['face pulls','s_face_pull'],
   ['hip thrusts','s_hip_thrust'],['bulgarians','s_bulgarian_split_squat']
  ].forEach(([q,id])=>ok(within(q,id,5),'"'+q+'" does not find it in the first five'));
});

t('a bare word means the lift the world has most names for',()=>{
  /* Two movements can fit a word equally; the tie used to fall
     alphabetically, which put the band curl above the barbell curl. */
  is(first('curls'),'s_barbell_curl','"curls" ');
  is(first('pulldown'),'s_lat_pulldown','"pulldown" ');
  is(first('pushdown'),'s_triceps_pushdown','"pushdown" ');
});

t('every synonym in the table actually fires',()=>{
  /* The pair that was broken looked right and matched nothing, because one
     side was not written in the folded spelling. Typing a left-hand side
     must return something. */
  const dead=[];
  O.SEARCH_SYN.forEach(p=>{
    if(!O.searchEx(p[0],O.CAT).length)dead.push(p[0]+' -> '+p[1]);
  });
  is(dead,[],'synonyms that find nothing:');
});

t('"triceps extentio" said Nothing found until the last letter was typed',()=>{
  /* A friend of Ivan's, 15 Dec, Add exercise in a workout: typing
     "triceps extentio" showed "Nothing found", and the movements appeared
     only once the word was finished. Every prefix of the query, from the
     moment the second word has started, must find a Triceps Extension
     movement — with the typo ("extentio", t for s) and without it. The
     expected ids are the catalogue's triceps extensions: a target of
     triceps and "Extension" in the English name, counted off the data. */
  const ext=new Set(O.CAT.filter(e=>(e.pri||[]).indexOf('triceps')>=0&&/Triceps Extension/.test(e.name)).map(e=>e.id));
  ok(ext.size>=3,'the catalogue has triceps extensions: '+ext.size);
  ['triceps extentio','triceps extensio'].forEach(full=>{
    for(let i='triceps e'.length;i<=full.length;i++){
      const q=full.slice(0,i), r=O.searchEx(q,O.CAT);
      ok(r.length,'"'+q+'" found nothing');
      ok(ext.has(r[0].id),'"'+q+'" put '+r[0].name+' first, not a triceps extension');
    }
  });
  /* Order-free, as in Hevy and Strong. */
  ok(ext.has(first('extentio triceps')),'"extentio triceps" ');
});

t('a typo in the word being typed still finds the lift, in Ukrainian too',()=>{
  /* «розгимання» is «розгинання» with one letter wrong; half typed, it is
     a prefix of nothing, and only the near miss on the start of the word
     can find it. */
  ok(O.searchEx('трицепс розгиман',O.CAT).some(e=>e.pri.indexOf('triceps')>=0),'«трицепс розгиман» ');
  ok(within('bench pres','s_bench_press',3),'"bench pres" ');
  /* A real match still beats a near miss: the near-miss pass is reached
     only when nothing matched exactly. */
  is(first('triceps pushdown'),'s_triceps_pushdown','"triceps pushdown" ');
  /* Short stubs stay strict: four letters do not reach for near misses. */
  is(O.searchEx('trxc',O.CAT).length,0,'"trxc" ');
});

/* ---------- narrowing ---------- */

t('every muscle and every piece of equipment belongs to exactly one group',()=>{
  /* Added to the data and forgotten here, it would simply stop being
     findable, and nothing else in the app would notice. */
  const seen={};
  O.MUS_GROUPS.forEach(g=>g.mus.forEach(k=>{
    ok(O.MUS[k],'group '+g.k+' names a muscle that does not exist: '+k);
    ok(!seen[k],k+' is in two groups');seen[k]=1;
  }));
  is(Object.keys(O.MUS).filter(k=>!seen[k]),[],'muscles in no group:');
  const es={};
  O.EQ_GROUPS.forEach(g=>g.eq.forEach(k=>{
    ok(O.EQ_UK[k],'group '+g.k+' names equipment that does not exist: '+k);
    ok(!es[k],k+' is in two groups');es[k]=1;
  }));
  is(Object.keys(O.EQ_UK).filter(k=>!es[k]),[],'equipment in no group:');
});

t('a group finds what its muscles find, and nothing else',()=>{
  const legs=O.filterEx(O.CAT,{mus:'legs'});
  const sum=new Set();
  O.musGroupBy('legs').mus.forEach(k=>O.filterEx(O.CAT,{mus:k}).forEach(e=>sum.add(e.id)));
  is(legs.length,sum.size,'the group and its parts disagree:');
  ok(legs.length>40,'legs should be a large part of the catalogue, got '+legs.length);
  ok(legs.every(e=>e.pri.some(m=>O.musGroupBy('legs').mus.indexOf(m)>=0)),'something slipped in');
});

t('a movement is listed for what it is prime mover for, not what it helps',()=>{
  /* The same rule the volume landmarks use. A chin-up is back work; listing
     it under biceps would promise direct work the engine does not count. */
  const chin=O.CAT.find(e=>e.id==='s_chin_up');
  ok(chin,'the chin-up is there');
  ok(O.exMatchMus(chin,'back'),'it is back work');
  ok(!O.exMatchMus(chin,'biceps'),'and not listed as biceps work, though the biceps help');
});

t('equipment narrows by group and by the single item',()=>{
  const free=O.filterEx(O.CAT,{eq:'free'});
  ok(free.every(e=>['barbell','dumbbell','kettlebell','plate'].indexOf(e.eq)>=0),'free weights only');
  const db=O.filterEx(O.CAT,{eq:'dumbbell'});
  ok(db.length&&db.every(e=>e.eq==='dumbbell'),'one item on its own');
  ok(db.length<free.length,'and narrower than its group');
  /* A home gym with dumbbells and nothing else still has plenty to do. */
  ok(db.length>60,'only '+db.length+' dumbbell movements');
});

t('the two filters combine, and an unknown one narrows nothing',()=>{
  const both=O.filterEx(O.CAT,{mus:'arms',eq:'dumbbell'});
  ok(both.length,'arms with dumbbells is not empty');
  ok(both.every(e=>e.eq==='dumbbell'&&O.exMatchMus(e,'arms')),'both hold');
  /* A filter key that is no longer in the data must not empty the list in
     silence — the lifter would see nothing and have no way to know why. */
  is(O.filterEx(O.CAT,{mus:'nosuchmuscle'}).length,0,'an unknown muscle matches nothing, honestly: ');
  is(O.filterEx(O.CAT,{}).length,O.CAT.length,'no filter, no narrowing: ');
});

t('searching and narrowing are independent',()=>{
  const q=O.searchEx('жим',O.CAT);
  const narrowed=O.filterEx(q,{eq:'dumbbell'});
  ok(narrowed.length,'there are dumbbell presses');
  ok(narrowed.every(e=>e.eq==='dumbbell'));
  /* order is the search's, not the filter's */
  const order=q.filter(e=>e.eq==='dumbbell').map(e=>e.id);
  is(narrowed.map(e=>e.id),order,'the filter kept the search order: ');
});

console.log('');
t('a part of a group is that muscle or that equipment alone, not the group with the same key',()=>{
  /* Ivan, English, the exercise filters: under "Back" a second "Back" and under
     "Machines" a second "Machine" — and choosing either gave the whole group,
     because the bare key IS the group's key. A part is stored as '=key'.
     Expected counts are counted straight off the catalogue, by hand-written
     rules, not by the matchers under test. */
  const cat=O.CAT;
  const lats=cat.filter(e=>(e.pri||[]).indexOf('back')>=0);
  const backGroup=cat.filter(e=>(e.pri||[]).some(m=>['back','traps','erectors'].indexOf(m)>=0));
  ok(lats.length>0&&lats.length<backGroup.length,'the catalogue has back work that is not lats work');
  is(cat.filter(e=>O.exMatchMus(e,'=back')).length,lats.length,'=back is the muscle');
  is(cat.filter(e=>O.exMatchMus(e,'back')).length,backGroup.length,'back is still the group');
  const mach=cat.filter(e=>e.eq==='machine'), machGroup=cat.filter(e=>['machine','cable','smith'].indexOf(e.eq)>=0);
  ok(mach.length>0&&mach.length<machGroup.length,'the catalogue has cables or Smith machines too');
  is(cat.filter(e=>O.exMatchEq(e,'=machine')).length,mach.length,'=machine is the equipment');
  is(cat.filter(e=>O.exMatchEq(e,'machine')).length,machGroup.length,'machine is still the group');
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
