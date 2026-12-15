/* OVERHUMAN — "Can't find variable: uiStep", mid-workout, and the first button
   offered to throw the workout away

   What Ivan saw on 15 Dec, 1:18:11 into a workout with 19 sets done: the
   logger replaced by «That screen could not be drawn — Something in the stored
   data cannot be read by this version», the black button «Discard the
   unfinished workout», and under it «Can't find variable: uiStep». Nothing was
   wrong with his data: the phone had loaded the new screen-train.js (which
   calls uiStep, PR #129) beside the kit.js of the deploy before, where uiStep
   did not exist yet. Two versions of the app on one page.

   Reproduced here the way it happened: the page is served exactly as on main,
   except kit.js, which is the one from before #129: today's file with uiStep
   not in it (the only difference that matters to this page). Then:
     - the screen says the app is updating, not that the data is bad;
     - its first button is «Reload the app», and no button discards the workout;
     - the workout in storage is untouched;
     - with the whole new version served again, that button reloads for real
       and the logger comes back with every set as it was.
   public/sw.js stops the mixed set from loading at all (test/sw.test.js);
   this is the way out for a phone that already has one.

   The running app (test/probe.js), iPhone 13, both languages, a real reload.
     node test/cant-find-variable.test.js                                     */
const {boot,must}=require('./probe.js');
const fs=require('fs'),path=require('path');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

/* kit.js as the deploy before #129 served it: everything but uiStep. */
const OLDKIT=fs.readFileSync(path.join(__dirname,'..','public','js','ui','kit.js'),'utf8').replace(/\bfunction uiStep\(/,'function uiStepNotYet(');
const TITLE={uk:'Застосунок оновлюється',en:'The app is updating'};
const RELOAD={uk:'Перезавантажити застосунок',en:'Reload the app'};
const DATA_WORDS=/Відхилити незавершене тренування|Discard the unfinished workout|не читається цією версією|cannot be read by this version/;

(async()=>{
  for(const lang of ['uk','en']){
    /* No service worker: Playwright's route cannot see requests a worker
       answers, and the mixed set is what is under test here, not the worker. */
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark',serviceWorkers:'block'}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page, wait=ms=>pg.waitForTimeout(ms||300);
    must(!/function uiStep\(/.test(OLDKIT),'the old kit.js already has uiStep — it would not reproduce the phone');

    /* A workout under way: the plan day begun, three sets of the first
       movement logged, the logger on screen. */
    const before=await pg.evaluate(()=>{
      ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
      const en=ST.draft.entries[0];
      en.sets.slice(0,3).forEach((s,i)=>{s.w=60+i*2.5;s.reps=10-i;s.done=true;s.warm=false});
      save();TAB=tabGym();NAV=[{screen:'log',params:{}}];render();
      return JSON.stringify(ST.draft);
    });
    await wait();
    must(await pg.$('.sorerow'),'the logger draws no soreness row, so it never calls uiStep — the case would not reproduce');
    must(await pg.$('#sw_0_0'),'the logger is not on screen');

    /* The phone's page: the new version with the old kit.js. */
    await pg.route('**/js/ui/kit.js*',r=>r.fulfill({status:200,contentType:'application/javascript',body:OLDKIT}));
    await pg.reload({waitUntil:'load'});await wait(900);
    const view=()=>pg.evaluate(()=>document.querySelector('#view')?document.querySelector('#view').innerText:document.body.innerText);
    must(/uiStep/.test(await view()),'the mixed page did not fail on uiStep: '+(await view()).slice(0,200));

    await t("Can't find variable: uiStep says the app is updating, not that the data is bad · "+lang,async()=>{
      const v=await view();
      ok(v.includes(TITLE[lang]),'no "'+TITLE[lang]+'": '+v.slice(0,200));
      ok(!DATA_WORDS.test(v),'still blames the stored data / offers to discard: '+v.slice(0,300));
    });
    await t('its first button reloads the app, and nothing offers to discard the workout · '+lang,async()=>{
      const b=await pg.evaluate(()=>[...document.querySelectorAll('#view button')].map(x=>({t:x.innerText.trim(),on:x.getAttribute('onclick')||'',primary:x.classList.contains('primary')})));
      ok(b.length,'no buttons');
      is(b[0].t,RELOAD[lang],'first button');
      ok(b[0].primary,'the reload is the primary button');
      ok(!b.some(x=>/dropBrokenDraft/.test(x.on)),'a discard button is offered: '+JSON.stringify(b));
    });
    await t('the workout in storage is untouched by the crash screen · '+lang,async()=>{
      is(await pg.evaluate(()=>JSON.stringify(ST.draft)),before);
    });
    await t('Reload the app, with the whole version served, brings the logger back with every set · '+lang,async()=>{
      await pg.unroute('**/js/ui/kit.js*');
      await pg.evaluate(()=>caches.open('overhuman-probe').then(c=>c.put('/stale',new Response('x'))));
      await Promise.all([pg.waitForEvent('load'),pg.click('#view button.primary')]);
      await wait(900);
      is(await pg.evaluate(()=>caches.keys()),[],'the app’s file caches were cleared');
      const v=await view();
      ok(!/uiStep/.test(v)&&!v.includes(TITLE[lang]),'still the crash screen: '+v.slice(0,200));
      is(await pg.evaluate(()=>JSON.stringify(ST.draft)),before,'the workout');
      ok(await pg.$('#sw_0_0')&&await pg.$('.sorerow'),'the logger with its soreness row is drawn');
      is(await pg.evaluate(()=>ST.draft.entries[0].sets.slice(0,3).map(s=>[s.w,s.reps,s.done])),[[60,10,true],[62.5,9,true],[65,8,true]],'the three logged sets');
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
