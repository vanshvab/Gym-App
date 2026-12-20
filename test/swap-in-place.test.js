/* OVERHUMAN — "I press swap and it makes a new one, and leaves the old one
   with its progress" (Ivan, 7 Dec, mid-workout; his video: incline barbell
   press with three warm-ups done, Swap → Find another → barbell bench; the
   incline stayed with all its sets and the bench appeared under it).

   Through the running app, both ways in — a row of the swap screen and the
   full search — on iPhone 13. The reason asked first decides how; there is no
   second question (Ivan, 15 Dec: «Навіщо мені 2 варіанти?»). "Logged the
   wrong exercise" moves every set in place, done ones as logged, and counts
   toward no swap statistics; any other reason with sets done keeps them under
   the old movement and puts the new one right after it; with nothing done the
   swap is in place. Afterwards the logger is open and the swapped movement is
   on screen. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

(async()=>{
  for(const lang of ['uk','en']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'light'}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page;
    const wait=ms=>pg.waitForTimeout(ms||250);
    /* A fresh day, the logger open, `done` sets of movement 1 ticked. */
    const fresh=done=>pg.evaluate(async n=>{
      ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
      const en=ST.draft.entries[1];
      for(let i=0;i<n;i++){const s=en.sets[i];if(s.w==='')s.w=40;if(s.reps==='')s.reps=10;s.done=true}
      save();TAB='train';NAV=[{screen:'log',params:{}}];render();
      return{n:ST.draft.entries.length,ex:en.exId,sets:en.sets.length};
    },done);
    const after=()=>pg.evaluate(()=>{
      const top=NAV.length?NAV[NAV.length-1].screen:null, h=document.querySelector('.exhead[data-ei="1"]'), b=h&&h.getBoundingClientRect();
      return{top,n:ST.draft.entries.length,ex:ST.draft.entries.map(e=>e.exId),
        sets:ST.draft.entries[1].sets.map(s=>!!s.done),was:ST.draft.entries[1].was,
        inView:!!b&&b.top>=0&&b.bottom<=innerHeight,sheet:!!document.querySelector('#scrim .sheetc')};
    });
    const openSwap=()=>pg.evaluate(()=>{go('swap',{ei:1})});
    const cand=()=>pg.evaluate(()=>SWAP_UI.rule[0]&&SWAP_UI.rule[0].id);

    const why=k=>pg.evaluate(k=>swapWhy(k),k);
    const noSheet=()=>pg.evaluate(()=>!document.querySelector('#scrim .sheetc'));

    await t('no set done: a row of the swap screen swaps in place at once · '+lang,async()=>{
      const s=await fresh(0);await openSwap();await wait();
      await why('plain');await wait();
      const id=await cand();ok(id,'no candidates — the case is out of date');
      await pg.evaluate(id=>swapTake(id),id);await wait(400);
      const a=await after();
      is(a.sheet,false,'a question with nothing done');
      is([a.top,a.n,a.ex[1]],['log',s.n,id]);
    });

    await t('the reasons list opens with "Logged the wrong exercise" · '+lang,async()=>{
      await fresh(0);await openSwap();await wait();
      const first=await pg.evaluate(()=>{const r=document.querySelector('[onclick^="swapWhy("]');return r&&r.getAttribute('onclick')});
      is(first,"swapWhy('wrong')");
    });

    await t('a bench press logged as the wrong exercise lost its done sets when replaced: a row moves them all, no question · '+lang,async()=>{
      const s=await fresh(2);await openSwap();await wait();
      await pg.evaluate(()=>{ST.profile.swapRun=undefined});
      await why('wrong');await wait();
      const id=await cand();ok(id,'no candidates — the case is out of date');
      await pg.evaluate(id=>swapTake(id),id);await wait(500);
      ok(await noSheet(),'a second question was asked');
      const a=await after();
      is([a.top,a.n,a.ex[1]],['log',s.n,id],'not in place');
      is(a.sets.filter(Boolean).length,2,'the done sets were lost');
      ok(a.was==null,'a corrected log reads as a swap: '+a.was);
      ok(a.inView,'the swapped movement is not on screen');
      is(await pg.evaluate(()=>ST.profile.swapRun==null||!Object.keys(ST.profile.swapRun).length),true,'a correction was counted as a swap');
    });

    await t('the wrong exercise, through the search: in place too, every done set with it · '+lang,async()=>{
      const s=await fresh(3);await openSwap();await wait();
      await why('wrong');await wait();
      await pg.evaluate(()=>swapSearch());await wait();
      ok(await pg.evaluate(()=>document.body.classList.contains('search-open')),'the search did not open');
      const id=await pg.evaluate(()=>['s_bench_press','s_dumbbell_bench_press','s_back_squat'].find(x=>exById(x)&&x!==ST.draft.entries[1].exId&&!ST.draft.entries.some(e=>e.exId===x)));
      ok(id,'no movement to search for — the case is out of date');
      await pg.evaluate(id=>pickTake(id),id);await wait(500);
      ok(await noSheet(),'a second question was asked');
      const a=await after();
      is([a.top,a.n,a.ex[1]],['log',s.n,id],'the search path added a movement');
      is(a.sets.filter(Boolean).length,3,'the done sets were lost');
    });

    await t('the equipment is busy with sets done: the old one keeps them, the new one right after, no question · '+lang,async()=>{
      const s=await fresh(2);await openSwap();await wait();
      await why('busy');await wait();
      const id=await cand();ok(id,'no candidates — the case is out of date');
      await pg.evaluate(id=>swapTake(id),id);await wait(500);
      ok(await noSheet(),'a second question was asked');
      const a=await after();
      is([a.top,a.n,a.ex[1],a.ex[2]],['log',s.n+1,s.ex,id]);
      is(a.sets.filter(Boolean).length,2,'the done sets left the movement they were done on');
    });

    await t('nothing threw · '+lang,async()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
