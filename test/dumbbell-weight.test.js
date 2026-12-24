/* OVERHUMAN — "30 kg is ONE dumbbell, per arm. Show how to enter the
   weight, or ask!" and "there I'll type 60" (Ivan, 7 Dec).

   A pair of dumbbells is kept as one value — the weight of one, as his Hevy
   history holds it (Dumbbell Row: 25–30 kg sets). Per movement he says
   whether he types one or both together; the logger shows and reads in it.
   On iPhone 13, through the running app and a real reload:
     - the first ticked set of a bilateral dumbbell movement asks once;
     - answering "both" after typing 60 stores 30, shows 60, and the chip says so;
     - switching to "one" shows the same set as 30 — one set, not two weights;
     - the answer survives a reload; a single-arm movement is never asked. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

(async()=>{
  for(const lang of ['uk','en']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'light'}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, wait=ms=>pg.waitForTimeout(ms||250);
    const ids=await pg.evaluate(()=>{
      ST.settings.wmode={};ST.settings.autoWarm=false;ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
      const pair=['s_dumbbell_bench_press','s_dumbbell_shoulder_press','s_incline_dumbbell_press'].find(x=>exById(x)&&wPair(x)&&!wSingle(x));
      const one=['s_single_arm_dumbbell_row'].find(x=>exById(x));
      draftSwap(ST.draft,0,pair);ST.draft.entries[0].sets.forEach(s=>{s.done=false;s.w='';s.warm=false});
      if(one){draftSwap(ST.draft,1,one);ST.draft.entries[1].sets.forEach(s=>{s.done=false;s.w='';s.warm=false})}
      save();TAB='train';NAV=[{screen:'log',params:{}}];render();
      return{pair,one};
    });
    await wait();
    const sheetText=()=>pg.evaluate(()=>{const e=document.querySelector('#scrim .sheetc');return e?e.innerText:''});

    await t('the first tick of a pair asks: one dumbbell or both · '+lang,async()=>{
      ok(ids.pair,'no bilateral dumbbell movement in the catalogue — the case is out of date');
      await pg.fill('#sw_0_0','60');await pg.fill('#sr_0_0','10');
      await pg.evaluate(()=>doneSet(0,0));await wait();
      const q=await sheetText();
      ok(/однієї гантелі|one dumbbell/i.test(q)&&/обох|both/i.test(q),'no question: '+q);
      ok(/30/.test(q),'the answer does not read in his own number (60 together = 30 each): '+q);
      is(await pg.evaluate(()=>ST.draft.entries[0].sets[0].done),false,'ticked before the answer');
    });
    await t('"both together": 60 typed is kept as 30, shown as 60, the set ticked · '+lang,async()=>{
      await pg.click('#scrim .sheetc [onclick*="\'both\'"]');await wait(400);
      const r=await pg.evaluate(()=>({w:ST.draft.entries[0].sets[0].w,done:ST.draft.entries[0].sets[0].done,
        shown:document.querySelector('#sw_0_0').value,chip:[...document.querySelectorAll('.exblock')][0].innerText}));
      is([r.w,r.done,r.shown],[30,true,'60']);
      ok(/обидві разом|both together/i.test(r.chip),'the chip does not say both: '+r.chip);
    });
    await t('the kg column says whose weight it is, in the logger and when a finished workout is edited · '+lang,async()=>{
      const col=()=>pg.evaluate(()=>[...document.querySelectorAll('.exblock')].slice(0,2).map(b=>{const e=b.querySelector('.sethead .wkg');return e?e.textContent:''}));
      is(await col(),[lang==='uk'?'обидві':'both',''],'both together, and a one-arm row');
      await pg.evaluate(id=>{wSet(id,'one');render()},ids.pair);
      is(await col(),[lang==='uk'?'1 гантель':'1 dumbbell',''],'one dumbbell');
      ok((await pg.getAttribute('#sw_0_0','aria-label')).includes(lang==='uk'?'1 гантель':'1 dumbbell'),'a screen reader is not told');
      await pg.evaluate(id=>{wSet(id,'both');render()},ids.pair);await wait();
    });
    await t('typing 50 in the next set stores 25 · '+lang,async()=>{
      await pg.fill('#sw_0_1','50');
      is(await pg.evaluate(()=>ST.draft.entries[0].sets[1].w),25);
    });
    await t('the answer survives a reload, and is not asked again · '+lang,async()=>{
      await pg.reload();await wait(900);
      await pg.evaluate(()=>{TAB='train';NAV=[{screen:'log',params:{}}];render()});await wait();
      const r=await pg.evaluate(id=>({mode:wMode(id),shown:document.querySelector('#sw_0_0').value}),ids.pair);
      is([r.mode,r.shown],['both','60']);
      await pg.fill('#sr_0_1','10');await pg.evaluate(()=>doneSet(0,1));await wait();
      is(await sheetText(),'','asked again');
    });
    await t('switched to one dumbbell from the chip: the same set reads 30 · '+lang,async()=>{
      await pg.evaluate(()=>wSheet(0));await wait();
      await pg.click('#scrim .sheetc [onclick*="\'one\'"]');await wait(300);
      const r=await pg.evaluate(()=>({w:ST.draft.entries[0].sets[0].w,shown:document.querySelector('#sw_0_0').value}));
      is([r.w,r.shown],[30,'30'],'one set became two weights');
    });
    await t('a single-arm movement is never asked · '+lang,async()=>{
      if(!ids.one){console.log('  (no single-arm dumbbell movement in the catalogue)');return}
      await pg.fill('#sw_1_0','30');await pg.fill('#sr_1_0','10');
      await pg.evaluate(()=>doneSet(1,0));await wait();
      is(await sheetText(),'','asked on a single-arm movement');
      is(await pg.evaluate(()=>ST.draft.entries[1].sets[0].w),30);
    });
    await t('nothing threw · '+lang,async()=>ok(P.clean(),P.errors.join(' ; ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
