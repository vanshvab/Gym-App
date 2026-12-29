/* OVERHUMAN — "Tick the filled-in ones" ticks only what the lifter filled in

   Usability review, 29 Dec: a planned day was started and finished at once,
   nothing ticked and nothing typed. The finish sheet offered, as its first
   and brightest button, «Відмітити заповнені (7) і завершити»: the seven were
   the warm-up ramp the app itself writes in (35 × 8, 55 × 5, 72,5 × 3 …), and
   the tap recorded seven warm-up sets nobody did.

   A set counts as filled in once the lifter typed one of its numbers; both
   numbers still the app's suggestion (s.as) is an untouched set. Checked
   through the running app: the sheet's button, then what the tap ticks.
   Red on the old code, which counted any set with a weight and reps.

     node test/finish-untouched-warmups.test.js                                */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m||'not true')}
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}

(async()=>{
  const p=await boot({lang:'en',seed:'lifter'});
  if(!p){console.log('SKIP no browser');console.log('0 passed, 1 failed');process.exit(1)}
  const pg=p.page;
  /* The day as the Start button opens it, warm-ups on. */
  const open=await pg.evaluate(()=>{ST.settings.warmup=true;NAV=[];beginDay(ST.mesos[0],0,mesoWeek(ST.mesos[0]));save();render();
    const sets=ST.draft.entries.flatMap(e=>e.sets);
    return{warm:sets.filter(s=>s.warm).length,sugg:sets.filter(s=>s.w!==''&&s.reps!==''&&s.as&&s.as.w&&s.as.reps).length}});
  must(open.sugg>0,'the day has no set whose weight and reps the app filled in, so there is nothing to check (warm-ups: '+open.warm+')');

  await t('nothing typed: the finish sheet offers no "tick the filled-in ones"',async()=>{
    await pg.evaluate(()=>finishPrompt());await pg.waitForTimeout(150);
    ok(await pg.$('#scrim .sheetc'),'the finish sheet did not open');
    ok(!(await pg.$('#scrim button[onclick="finishTickFilled()"]')),'the sheet offers to tick '+open.sugg+' sets the app filled in and nobody touched');
    await pg.evaluate(()=>closeSheet());
  });

  await t('the tap ticks no set the lifter never touched',async()=>{
    const n=await pg.evaluate(()=>{finishTickFilled();return ST.draft?ST.draft.entries.flatMap(e=>e.sets).filter(s=>s.done).length:-1});
    ok(n===0,n+' untouched sets were recorded as done');
    await pg.evaluate(()=>{NAV=[];render()});
  });

  /* One number typed over (the reps of the first warm-up) makes it the lifter's own: that one is offered and ticked, alone. */
  await t('a set with one number typed by the lifter is filled in, and it alone is ticked',async()=>{
    const r=await pg.evaluate(()=>{
      const s=ST.draft.entries[0].sets[0]; s.reps=6; setOwn(s,'reps'); save();
      finishPrompt();
      const b=document.querySelector('#scrim button[onclick="finishTickFilled()"]'), label=b?b.textContent:'';
      closeSheet(); finishTickFilled();
      const done=ST.draft.entries.flatMap(e=>e.sets).filter(x=>x.done);
      return{label,done:done.length,first:ST.draft.entries[0].sets[0].done}});
    ok(/\(1\)/.test(r.label),'the button should count 1 set, it says: '+r.label);
    ok(r.done===1&&r.first,'ticked '+r.done+' sets; the typed one ticked: '+r.first);
  });

  await t('no page errors',()=>ok(p.clean(),p.errors.join(' | ')));
  await p.close();
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('0 passed, 1 failed');process.exit(1)});
