/* OVERHUMAN — Settings on a computer: the list beside the open section (ui/desktop.js deskLd)

   Ivan, 28 Dec, of the picture of Settings with its list on the left and Training on the right: «гарно робимо так».

     1. 1440, Settings on top: its own screen is the list on the left (with its Back), the right asks to choose.
     2. A row opens its section on the right; the list stays, that row lit, the list's Back put away (the section has
        its own), the section's Back there.
     3. Another row of the list opens its section in the same place: one level, not two, so Back returns to the list
        in one step, and the browser's back the same.
     4. A section of a section (Training › Effort) keeps Training lit.
     5. Narrowed to 1000 px the page is the phone's again: one screen, no list beside it; widened, the list comes back.
     6. At 390 nothing of it: the phone is untouched.
     7. Activities the same way: the log on the left, an activity's page on the right, its row lit, a row swaps it.

     node test/desk-list-detail.test.js */
const {boot}=require('./probe.js');
const require_acts=require('./sweep.js').SCREENS.find(x=>x[0]==='activities: swim and run')[1];
let pass=0,fail=0;
const t=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+String(e&&e.message||e).split('\n')[0])}};
const ok=(c,m)=>{if(!c)throw new Error(m||'not ok')};
const STATE=()=>({nav:NAV.map(x=>x.screen).join('>'),ld:document.body.classList.contains('dkld'),
  list:!!document.querySelector('#view>.dkld-l'),own:!!document.querySelector('#view>.dkld-l.own'),
  pick:!!document.querySelector('#view>.dkld-d .dkld-pick'),
  lit:[...document.querySelectorAll('#view>.dkld-l .dkld-on')].map(e=>e.id).join(','),
  listBack:[...document.querySelectorAll('#view>.dkld-l .k-back')].filter(b=>b.getClientRects().length&&getComputedStyle(b).visibility!=='hidden').length,
  detBack:[...document.querySelectorAll('#view>.dkld-d .k-back')].filter(b=>b.getClientRects().length).length,
  title:(document.querySelector('#view>.dkld-d .k-title')||{}).textContent||''});

(async()=>{
  for(const [lang,th] of [['uk','dark'],['en','light']]){
    const P=await boot({lang,seed:'lifter',clock:'2026-12-21T17:30:00',page:{viewport:{width:1440,height:900},colorScheme:th,reducedMotion:'reduce'}});
    if(!P){console.log('FAIL no browser\n\n0 passed, 1 failed');process.exit(1)}
    const p=P.page, at=lang+' '+th;
    const S=()=>p.evaluate(STATE);
    await p.evaluate(()=>{TAB='me';NAV=[];render();go('settings')});await p.waitForTimeout(400);
    await t(at+' 1: Settings on top is the list, with its Back, and the right asks to choose',async()=>{const s=await S();
      ok(s.ld&&s.list&&!s.own&&s.pick&&s.listBack===1,JSON.stringify(s))});
    await p.click('#p_train');await p.waitForTimeout(400);
    await t(at+' 2: a row opens its section on the right, the list beside it, the row lit, one Back',async()=>{const s=await S();
      ok(s.nav==='settings>setTrain'&&s.own&&s.lit==='p_train'&&s.listBack===0&&s.detBack===1&&s.title.length>0,JSON.stringify(s))});
    await p.click('#view>.dkld-l #p_food');await p.waitForTimeout(400);
    await t(at+' 3: another row opens in the same place, one level',async()=>{const s=await S();
      ok(s.nav==='settings>setFood'&&s.lit==='p_food',JSON.stringify(s))});
    await p.click('#view>.dkld-d .k-back');await p.waitForTimeout(400);
    await t(at+' 3: Back returns to the list in one step',async()=>{const s=await S();ok(s.nav==='settings'&&s.pick,JSON.stringify(s))});
    await p.click('#p_train');await p.waitForTimeout(300);await p.click('#view>.dkld-l #p_food');await p.waitForTimeout(300);
    await p.goBack().catch(()=>{});await p.waitForTimeout(500);
    await t(at+' 3: the browser\'s back the same',async()=>{const s=await S();ok(s.nav==='settings',JSON.stringify(s))});
    await p.evaluate(()=>{go('setTrain');go('setEff')});await p.waitForTimeout(400);
    await t(at+' 4: a section of a section keeps its section lit',async()=>{const s=await S();ok(s.nav==='settings>setTrain>setEff'&&s.lit==='p_train',JSON.stringify(s))});
    await p.setViewportSize({width:1000,height:900});await p.waitForTimeout(400);
    await t(at+' 5: narrowed to 1000 the phone\'s page, one screen',async()=>{const s=await S();ok(!s.ld&&!s.list&&s.nav==='settings>setTrain>setEff'&&
      await p.evaluate(()=>document.querySelectorAll('#view .k-screen').length===1),JSON.stringify(s))});
    await p.setViewportSize({width:1440,height:900});await p.waitForTimeout(400);
    await t(at+' 5: widened, the list comes back',async()=>{const s=await S();ok(s.ld&&s.own&&s.lit==='p_train',JSON.stringify(s))});
    await p.setViewportSize({width:390,height:844});await p.evaluate(()=>{NAV=[];go('settings');go('setFood')});await p.waitForTimeout(400);
    await t(at+' 6: at 390 nothing of it',async()=>{const s=await S();ok(!s.ld&&!s.list,JSON.stringify(s))});
    /* Activities: the same, the log on the left and one activity's page on the right. */
    await p.setViewportSize({width:1440,height:900});
    await p.evaluate(js=>{NAV=[];TAB='prog';(0,eval)(js);render()},require_acts);await p.waitForTimeout(400);
    await t(at+' activities: the log is the list, the right asks to choose',async()=>{const s=await S();ok(s.ld&&!s.own&&s.pick,JSON.stringify(s))});
    await p.click('#view .actrow');await p.waitForTimeout(400);
    await t(at+' activities: one opens on the right, its row lit',async()=>{const s=await S();ok(/^acts>act$/.test(s.nav)&&s.own&&s.lit!==undefined&&
      await p.evaluate(()=>document.querySelectorAll('#view>.dkld-l .actrow.dkld-on').length===1),JSON.stringify(s))});
    await p.click('#view>.dkld-l .actrow:nth-child(2)');await p.waitForTimeout(400);
    await t(at+' activities: another opens in the same place, its row lit',async()=>{const s=await S();ok(s.nav==='acts>act'&&
      await p.evaluate(()=>{const r=document.querySelector('#view>.dkld-l .actrow.dkld-on');return!!r&&r===document.querySelectorAll('#view>.dkld-l .actrow')[1]}),JSON.stringify(s))});
    await t(at+' no page errors',async()=>ok(P.clean(),P.errors.join(' | ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
