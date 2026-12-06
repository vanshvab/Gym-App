/* OVERHUMAN — the warm-up slot, on the screen Ivan was looking at.

   His plan showed:

       Warm Up      Reps 1-1
                    Rest 2:30

   The kinds are settled in domain/exercise-search.js and checked against his
   own export in test/timed-exercises.test.js. This is the other half: that
   the screen he actually opened draws a duration and nothing else, in both
   languages, and that the logger gives him one block with a minutes field
   and no rest timer.

   Boots through test/probe.js, which refuses to measure until the language,
   the screen and the seeded state are each verified. */
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);
  if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

(async function(){
  for(const lang of ['uk','en']){
    const p=await boot({lang:lang,seed:'lifter',
      page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}

    const r=await p.page.evaluate(async function(){
      const w=()=>new Promise(r=>setTimeout(r,180));
      const m=ST.mesos.find(x=>x.active)||ST.mesos[0];
      m.days[0].slots.unshift(planNewSlot(m,'s_warm_up',{}));
      save(); PE=m.id;
      TAB='train';NAV=[{screen:'mesoEdit',params:{id:m.id}}];render();await w();
      peSlot(0,0); await w();
      const sh=document.querySelector('#scrim .sheetc');
      const out={slot:sh?sh.innerText.replace(/\n+/g,' | '):'',
        sl:JSON.parse(JSON.stringify(m.days[0].slots[0]))};
      closeSheet(); await w();

      /* And the logger: one block, minutes, and the rest timer left alone. */
      beginDay(m,0,mesoWeek(m)); await w();
      const en=ST.draft.entries[0];
      out.entry={n:en.sets.length,keys:Object.keys(en.sets[0]).sort(),
        w:en.sets[0].w,reps:en.sets[0].reps,tgt:en.tgt};
      TAB='train';NAV=[{screen:'log',params:{}}];render(); await w();
      const sec=[].find.call(document.querySelectorAll('section'),
        function(s){return /Warm Up|Розминка/.test(s.innerText)});
      out.log=sec?sec.innerText.replace(/\n+/g,' | '):'';
      out.restChip=!!(sec&&/Відпочинок|Rest/.test(sec.innerText));
      /* Finishing the block must not start a rest countdown. */
      setVal(0,0,'min','10'); doneSet(0,0); await w();
      out.resting=!!(typeof REST!=='undefined'&&REST&&REST.until);
      return out;
    });

    t('the slot asks for a duration, not repetitions ('+lang+')',function(){
      ok(/Тривалість|Duration/.test(r.slot),'no duration row: '+r.slot.slice(0,120));
      ok(!/Повторення|Reps\b/.test(r.slot),'the slot still asks for repetitions: '+r.slot.slice(0,120));
      ok(!/Відпочинок|Rest\b/.test(r.slot),'the slot still offers a rest between sets: '+r.slot.slice(0,120));
    });
    t('one block of ten minutes, every week and on the deload ('+lang+')',function(){
      is(r.sl.ws,[1,1,1,1],'a warm-up gained sets across the block');
      is(r.sl.dl,1,'a warm-up was halved on the deload');
      is(r.sl.sec,600);
    });
    t('the logger gives one block with no weight and no reps ('+lang+')',function(){
      is(r.entry.n,1,'more than one block');
      is([r.entry.w,r.entry.reps],['',''],'the block carries a weight or repetitions');
      is([r.entry.tgt.lo,r.entry.tgt.hi,r.entry.tgt.reps],[undefined,undefined,null],
        'the target still asks for a rep range');
      ok(r.entry.tgt.sec>0,'the block has no suggested length');
    });
    t('and no rest to add a set to or to count down ('+lang+')',function(){
      is(r.restChip,false,'the rest chip is on a warm-up: '+r.log.slice(0,120));
      ok(!/Додати сет|Add set/.test(r.log),'a warm-up offers another set: '+r.log.slice(0,120));
      is(r.resting,false,'finishing the warm-up started the rest timer');
    });
    t('nothing threw ('+lang+')',function(){ok(p.clean(),p.errors.join(' ; '))});
    await p.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
