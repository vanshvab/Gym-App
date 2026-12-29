/* What is typed stays typed, whatever happens in the background (P0, Ivan, 11 Dec).

   Ivan's video, live v427, beta, Health, English: he taps the Weight field,
   types "82" or "82,", and a moment later the keyboard closes on its own and
   the field is empty again (the placeholder 82.9). Every time.

   The cause: redraws nobody asked for. When the app comes to the front it
   pulls the account's copy; when the account has moved on — the same account
   open on another device, or a push that meets a 409 — the sync redraws the
   whole screen (render()), the field the person is typing in is replaced by a
   fresh one, and on an iPhone the keyboard goes with it. Garmin's new records,
   the Connections screen, the friends list and an open chat redrew the same
   way. The pulse alone checked that nobody was typing.

   Why test/keyboard-steady.test.js (rule 9: type 30 characters, nothing
   moves) never saw it: it measures geometry in a page that is signed out, so
   there is no sync, no pulse, no Garmin — the redraw that kills the field
   never happens there — and it reads positions, not whether the field it
   typed into is still the one with the focus and the text.

   Here, on iPhone 13, signed in against a stand-in server that behaves like
   the real one (state revisions, 409 with the account's copy), for every
   screen and sheet layout-lint opens, in the classic design and the beta:
   every visible field is tapped, a real value is typed (a weight with a
   decimal comma in number fields), then the background happens — the account
   moves on (another device saved), the app comes to the front, and the page
   clock runs 31 s, past every timer the app keeps (the sync's 4 s, the
   pulse's and the plan's 20 s, the weekly report's 30 s, the chat's 3 s).
   The same field must still have the focus and hold exactly what was typed.

   Then the end of it: the weight is recorded with a comma and with a dot, in
   both designs, under the same background, the page is reloaded for real and
   the weigh-in is in the state. */
const fs=require('fs'),path=require('path');
const {boot}=require('./probe.js');
const {SCREENS,SHEETS}=require('./layout-lint.test.js');
let pass=0,fail=0;
const ONLY=process.env.ONLY?new RegExp(process.env.ONLY):null;   // a subset, for checking a mutation quickly
async function t(n,f){if(ONLY&&!ONLY.test(n))return;try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

/* Everything that takes typing. The app's own number pad fields (data-pad)
   are typed into through the same keys a hardware keyboard sends. */
const FIELD=['input:not([type])','input[type=text]','input[type=number]','input[type=search]','input[type=email]','input[type=tel]','textarea']
  .map(s=>s+':not([readonly]):not([disabled])').join(',');
/* iPhone 13 with the keyboard up (291 + the 45 px suggestion bar). */
const KB=336;
/* A day's weight the way Ivan types it, and a few words for a text field. */
const NUM='82,4', TEXT='Oats 2';

/* Four parts, so each stays inside the runner's time limit (24 Dec: in two halves the first took 392 s on GitHub, the
   second went past its limit and its shard was stopped at 25 minutes). The fields are dealt round like cards: every
   part opens every place and counts every field, and types into each fourth one, so the logger's screens with some 50
   fields each cannot fall into one part and every field belongs to exactly one. This file takes the first hand and
   records the weight; test/typing-survives-2, -3 and -4.test.js take the others. */
const CASES=SCREENS.map(c=>({id:c.id,go:c.go})).concat(SHEETS);
const PARTS=['first','second','third','fourth'];

async function main(part){
  const hand=PARTS.indexOf(part);if(hand<0)throw new Error('no such part: '+part);
  let P;
  /* No service worker: once it holds the page, a second or two after the load, Playwright's route() may not see a
     request, and the stand-in server below is never asked (CI red on #428, 23 Dec). As in api-errors.test.js. */
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-05T08:20:00+01:00',
    page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}})}catch(e){P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page;
  /* The real Open Food Facts products layout-lint opens a portion with. */
  const OFF='window.__OFF='+fs.readFileSync(path.join(__dirname,'fixtures','real','off-products.json'),'utf8');
  await pg.addScriptTag({content:OFF});

  /* The stand-in server. /api/state as worker/state.js answers it: GET is the
     account's copy and its revision; POST from the revision it was based on
     takes the next one, from an older one is 409 with the account's copy.
     The pulse counts a new message on every ask, so it always has news. */
  let acct={rev:0,enc:null,data:null,updated_at:''}, unread=0, inflight=0;
  await pg.route('**/api/**',async route=>{
    inflight++;
    try{
      const req=route.request(), p=new URL(req.url()).pathname.replace(/^\/api\//,''), m=req.method();
      const J=(o,s)=>route.fulfill({status:s||200,contentType:'application/json',body:JSON.stringify(o)});
      if(p==='state'&&m==='GET')return await J(acct);
      if(p==='state'&&m==='POST'){
        const b=JSON.parse(req.postData()||'{}');
        if((b.base||0)!==acct.rev)return await J({error:'conflict',rev:acct.rev,enc:acct.enc,data:acct.data,updated_at:acct.updated_at},409);
        acct={rev:acct.rev+1,enc:b.enc,data:b.data,updated_at:new Date().toISOString()};
        return await J({rev:acct.rev,updated_at:acct.updated_at});
      }
      if(p==='pulse')return await J({requests:0,unread:++unread,invites:0,last:null});
      /* The family this phone holds is the one the server knows. An empty answer means "no family any more": one that
         arrived late took the next family screen away before its field was tapped (nd-fam-item, CI, 28 Dec). */
      if(p==='family'&&m==='GET'){
        const k=await pg.evaluate(()=>{const k=famKeep();return{fam:k.fam||null,incoming:k.incoming||[],max:k.max||5}}).catch(()=>null);
        return k?await J(k):undefined;      // the page is closed: the walk is over, nobody waits for the answer
      }
      return await J({});
    }finally{inflight--}
  });
  /* Signed in, sync consented, and the account seeded from this device. */
  await pg.evaluate(()=>{CL().token='t';CL().user={id:1,email:'lifter@example.com',handle:'lifter'};
    CL().consent={sync:{granted:true,at:Date.now(),v:CONSENT_V.sync}};save()});
  const idle=async()=>{
    for(let i=0;i<60;i++){
      const busy=await pg.evaluate(()=>!!(SYNCING||PULSEBUSY||(typeof GBUSY!=='undefined'&&GBUSY)));
      if(!busy&&!inflight)return;
      await pg.waitForTimeout(50);
    }
    throw new Error('the stand-in server never went quiet');
  };
  await pg.evaluate(()=>syncNow(true));await idle();
  ok(acct.rev>0,'the device never seeded the account — nothing here would test the sync');

  /* The background, all of it: another device saves (the account moves on),
     the app comes to the front, and every timer gets its turn. */
  const background=async()=>{
    acct=Object.assign({},acct,{rev:acct.rev+1,updated_at:new Date().toISOString()});
    await pg.evaluate(()=>{LASTPULL=0;document.dispatchEvent(new Event('visibilitychange'))});
    await idle();
    await pg.clock.runFor(31000);
    await idle();
    await pg.clock.runFor(5000);    // a push the pull scheduled, and its 409
    await idle();
  };

  const open=async go=>{
    await pg.waitForFunction(()=>typeof FAMBUSY==='undefined'||!FAMBUSY);   // an answer about the screen before is in
    await pg.evaluate(function(go){
      if(typeof SHEET!=='undefined'&&SHEET)closeSheet();
      if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
      /* eslint-disable no-eval */ eval(go);
      render();
    },go);
    // sbArrive restores a draft on a timer and can replace every repeat id.
    // Enumerate the actual fields only after that first read, before typing.
    if(await pg.$('#sb_w'))await pg.waitForFunction(()=>SB&&SB.e===NAV.at(-1)&&SB.read);
    await pg.evaluate(()=>document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}}));
  };
  /* The visible fields of what is open: the sheet when there is one, else the page. */
  const fields=()=>pg.evaluate(function(q){
    const scope=document.querySelector('#scrim .sheet')||document;
    const vis=e=>{const r=e.getBoundingClientRect();if(r.width<1||r.height<1)return false;
      for(let p=e;p&&p!==document;p=p.parentElement){const c=getComputedStyle(p);if(c.display==='none'||c.visibility==='hidden')return false}return true};
    let n=0;
    return[...scope.querySelectorAll(q)].filter(vis).map(e=>{if(!e.id)e.id='__tf'+(n++);
      const num=e.type==='number'||/^(decimal|numeric|none)$/.test(e.inputMode||'')||e.hasAttribute('data-pad');
      return{id:e.id,num:num,type:e.type}});
  },FIELD);

  let seen=0;
  for(const C of CASES){
    await open(C.go);
    const list=await fields();
    for(let i=0;i<list.length;i++){
      const F=list[i];
      if(seen++%PARTS.length!==hand)continue;
      await t(C.id+' · #'+F.id,async()=>{
        await open(C.go);
        /* A field with no id of its own is found again by its place among the visible ones. */
        const again=(await fields())[i];
        ok(again&&again.num===F.num,'the field is not drawn again when the screen is opened again');
        const sel='#'+CSS_escape(again.id);
        ok(await pg.$(sel),'the field is not drawn again when the screen is opened again');
        await pg.evaluate(s=>{const e=document.querySelector(s);e.scrollIntoView({block:'center'})},sel);
        try{await pg.tap(sel,{timeout:1500})}catch(e){await pg.focus(sel)}
        await P.keyboard(KB,sel);
        const want=F.num?(F.type==='number'?NUM.replace(',','.'):NUM):TEXT;
        await pg.evaluate(s=>{const e=document.querySelector(s);window.__tf=e;try{e.select()}catch(x){}},sel);
        await pg.keyboard.type(want,{delay:20});
        const typed=await pg.evaluate(()=>window.__tf.value);
        /* What the field took of it — a field may cap its length or keep only
           digits; what it took is what must survive. */
        ok(typed.length>0,'the field took none of '+JSON.stringify(want));
        await background();
        const now=await pg.evaluate(()=>({same:document.activeElement===window.__tf,inDoc:document.contains(window.__tf),
          act:document.activeElement&&(document.activeElement.id||document.activeElement.tagName),
          val:(document.activeElement&&document.activeElement.value),still:window.__tf.value}));
        ok(now.inDoc,'the field was thrown away by a redraw while it was being typed in (focus now on '+now.act+')');
        ok(now.same,'the focus left the field while it was being typed in: now on '+now.act);
        ok(now.still===typed,'what was typed changed: '+JSON.stringify(typed)+' → '+JSON.stringify(now.still));
        await P.keyboard(0);
      });
    }
  }
  await t('the sweep found fields to type into',async()=>ok(ONLY||seen>=80,'only '+seen+' fields — the screen list is out of date'));

  /* Recording the weight, the way Ivan does it: comma and dot, on Body and on
     Health. The background runs between the typing and
     the tap on Record; then the page is reloaded for real. */
  /* The sweep's cycle screens gave this person a cycle (sweep.js CYCLE_ON:
     13 period starts), and since the cycle's own consent (#222, 21 Dec) every start asks
     whether the account may keep it too, in a sheet over the screen. The
     reload in the cases below is such a start: left unanswered, the question
     opened over Health and the tap on the weight field met the sheet (CI red
     on #278 and #303, 21 Dec). This person answers it first, "not now", the
     way the question itself takes the answer (asked again no sooner than 30
     days later). */
  if(await pg.evaluate(()=>{if(SHEET)closeSheet();return privAskDue()})){
    await pg.evaluate(()=>consentAsk());
    ok(await pg.$('#scrim [data-consent=cycle] [data-no]'),'the cycle question is due but was not asked');
    await pg.tap('#scrim [data-consent=cycle] [data-no]');
    await pg.waitForFunction(()=>!SHEET&&!privAskDue());
  }
  const WEIGHT=[
    {d:'Body', go:"TAB='me';NAV=[{screen:'body'}]"},
    {d:'Health',  go:"TAB='health';NAV=[]"}];
  if(part==='first')for(const W of WEIGHT)for(const [typedW,kg] of [['82,4',82.4],['81.7',81.7]]){
    await t('weight '+typedW+' · '+W.d+' · recorded and still there after a reload',async()=>{
      await pg.evaluate(function(go){if(SHEET)closeSheet();ST.profile.bw=(ST.profile.bw||[]).filter(b=>b.date!==today());save();
        /* eslint-disable no-eval */ eval(go);render()},W.go);
      ok(await pg.$('#bwin'),'no weight field on '+W.d);
      /* Nothing lies over the field: a sheet that opened on its own after the
         reload (a question asked at every start) is named here, not met as a
         30 s tap timeout. */
      const cover=await pg.evaluate(()=>{const e=document.querySelector('#scrim .sheet');
        return SHEET&&e?(e.querySelector('[data-consent]')?'the consent question «'+e.querySelector('[data-consent]').dataset.consent+'»':(e.textContent||'').trim().slice(0,60)):''});
      ok(!cover,'a sheet covers the weight field on '+W.d+': '+cover);
      await pg.tap('#bwin');await P.keyboard(KB,'#bwin');
      await pg.keyboard.type(typedW,{delay:20});
      await background();
      ok(await pg.evaluate(()=>document.activeElement&&document.activeElement.id==='bwin'),'the weight field lost the focus');
      ok(await pg.evaluate(()=>$('#bwin').value)===typedW,'the weight field no longer says '+typedW);
      /* The keyboard put away with its ✓ before Record: the redraw owed from
         the background runs now, and what was typed must come through it. */
      await pg.evaluate(()=>document.activeElement.blur());
      await P.keyboard(0);
      await background();
      await pg.clock.runFor(500);
      ok(await pg.evaluate(()=>$('#bwin').value)===typedW,'after the keyboard went down the weight field no longer says '+typedW);
      await pg.evaluate(()=>bodyBW());
      await pg.reload();
      await pg.addScriptTag({content:OFF});
      await pg.waitForFunction(()=>typeof ST!=='undefined'&&ST.profile);
      const got=await pg.evaluate(()=>{const b=(ST.profile.bw||[]).find(x=>x.date===today());return b?b.kg:null});
      ok(got===kg,'after the reload today\'s weight is '+got+', typed '+typedW+' ('+kg+' kg)');
    });
  }

  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exitCode=fail?1:0;
}
const run=part=>main(part).catch(e=>{console.error(e);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});

/* CSS.escape for an id, here in Node. */
function CSS_escape(s){return String(s).replace(/([^\w-])/g,'\\$1')}
module.exports={main:run};
if(require.main===module)run('first');
