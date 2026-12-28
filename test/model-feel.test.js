/* OVERHUMAN — "Sleep and how you feel" on Strategy's model card can be answered.

   What was open (handoff, nutrition zone): the row counted days answered but
   had no action — the questions were asked only after a workout, so a rest day
   could never be answered and the row could sit at "0 of 7" with nowhere to go.
   Now the row has "Answer for today": a sheet with the same four questions as
   the finish screen. A tap is saved at once, the sheet shows the answer, and
   after closing and a real reload the row counts the day.
   Expected values are what the person sees: 0 of 7 before, 1 of 7 after one
   answer today; sleep "Добре" is the 4th of 5, stored as 3 (scale 0–4).

   Boots through test/probe.js. Without Playwright it says so and exits 0. */
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const ROW="(function(){var r=[...document.querySelectorAll('.mrow')].find(function(x){return /Сон і самопочуття|Sleep and how you feel/.test(x.textContent)});"+
  "return r?{val:r.querySelector('.mrowh .num').textContent,btn:!!r.querySelector('button')}:null})()";

async function run(lang){
  /* no answers in the last 7 days, the question switched on */
  const p=await boot({lang,seed:'lifter',state:"setAskWellbeing(true);for(var i=0;i<8;i++){setPrivDay(addDays(today(),-i),{sleep:null,energy:null,calm:null,mood:null})}"});
  if(!p)return null;
  const o={lang};
  await p.screen("closeSheet();NAV=[{screen:'strategy',params:{}}]",'.mcardm');
  /* the row may sit under "ready" only when done; open any closed details */
  await p.page.evaluate(()=>document.querySelectorAll('details.mdone').forEach(d=>d.open=true));
  o.before=await p.value(ROW);
  const btn=await p.page.evaluateHandle(()=>[...document.querySelectorAll('.mrow')].find(x=>/Сон і самопочуття|Sleep and how you feel/.test(x.textContent)).querySelector('button'));
  await btn.asElement().click();
  await p.page.waitForSelector('#scrim .scale');
  o.scales=await p.page.evaluate(()=>document.querySelectorAll('#scrim .scale').length);
  /* The tap waits until the sheet stands. A sheet slides in for 0.42 s (sheetIn), and a press that comes down on an
     answer while it still moves comes up over something else: the browser then gives the click to the card and
     nothing is stored. Playwright looks for the button, then presses, then releases, as three separate steps; on a busy
     CI machine the three landed inside the slide (28 Dec, PR 704: "got null want 3", the sheet open, no page error;
     alone again it passed). A press 200 ms after the sheet opens, released 30 ms later, does exactly that every time. */
  await p.page.waitForFunction(()=>{const s=document.querySelector('#scrim .sheet');
    return !!s&&!s.getAnimations().some(a=>a.playState==='running')});
  /* sleep: the 4th answer */
  await p.page.click('#scrim .scale >> nth=0 >> button >> nth=3');
  o.pressed=await p.page.evaluate(()=>[...document.querySelectorAll('#scrim .scale')][0].querySelectorAll('button[aria-pressed="true"]').length);
  o.stored=await p.value("(privDay(today())||{}).sleep");
  o.stillOpen=await p.page.evaluate(()=>!!document.querySelector('#scrim .scale'));
  await p.page.evaluate('closeSheet();render()');
  o.after=await p.value(ROW);
  await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);
  await p.screen("closeSheet();NAV=[{screen:'strategy',params:{}}]",'.mcardm');
  await p.page.evaluate(()=>document.querySelectorAll('details.mdone').forEach(d=>d.open=true));
  o.reloaded=await p.value(ROW);
  o.storedAfter=await p.value("(privDay(today())||{}).sleep");
  o.clean=p.clean();o.errors=p.errors;
  await p.close();
  return o;
}

(async function(){
  const uk=await run('uk');
  if(!uk){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const en=await run('en');
  t('uk: the row starts at 0 of 7 and has a button',function(){ok(uk.before&&uk.before.btn,'no button');ok(/^0 з 7/.test(uk.before.val),uk.before.val)});
  t('en: the row starts at 0 of 7 and has a button',function(){ok(en.before&&en.before.btn,'no button');ok(/^0 of 7/.test(en.before.val),en.before.val)});
  [uk,en].forEach(function(r){
    t(r.lang+': the button opens the same four questions as after a workout',function(){is(r.scales,4)});
    t(r.lang+': a tap is stored at once (sleep 4th answer = 3) and the sheet shows it',function(){is(r.stored,3);is(r.pressed,1);ok(r.stillOpen,'the sheet closed on a tap')});
    t(r.lang+': after closing, and after a real reload, the row counts today',function(){
      ok(/^1 (з|of) 7/.test(r.after.val),'after '+r.after.val);ok(/^1 (з|of) 7/.test(r.reloaded.val),'reloaded '+r.reloaded.val);is(r.storedAfter,3);
    });
    t(r.lang+': no page errors',function(){ok(r.clean,r.errors.join(' | '))});
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
