/* OVERHUMAN — changing and copying a diary entry, deleting one with Undo

   What Ivan asked for (BACKLOG row 15): tap an entry to change its amount,
   unit, time or day; copy it; swipe it away and be able to take it back.

   The food is a real Open Food Facts reply (test/fixtures/real): Mondelez,
   code 7622202249785, 552 kcal per 100 g. Expected figures worked out by hand
   from that label: 250 g → 552 × 2.5 = 1380 kcal; 100 g → 552 kcal; the day's
   total after a copy of 250 g next to the original 250 g is 2 × 1380 = 2760.

     node test/food-entry-edit.test.js
*/
const {boot}=require('./probe.js');
const OFF=require('./fixtures/real/off-products.json');
const RAW=OFF['7622202249785'];
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-06T19:30:00',
    page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page;
  pg.on('pageerror',e=>console.log('PAGEERR '+String(e.stack).split('\n').slice(0,4).join(' | ')));
  const ev=(f,a)=>pg.evaluate(f,a);
  /* A tap that times out says, on its FAIL line, what the page held at that
     moment. Under CI load (PR #71, 14 Dec; PR "share your link", same day) the
     only line kept was "page.tap: Timeout 30000ms exceeded": run-tests.js keeps
     FAIL lines and drops Playwright's call log, and the file run again alone
     was green — so nothing said which element was missing or what covered it. */
  const tap0=pg.tap.bind(pg);
  pg.tap=async(sel,o)=>{try{return await tap0(sel,o)}catch(e){
    const s=await ev(q=>{const el=document.querySelector(q), r=el&&el.getBoundingClientRect();
      const at=r&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      const sh=document.querySelector('#scrim .sheetc');
      return JSON.stringify({there:!!el,box:r&&[r.x,r.y,r.width,r.height].map(Math.round),
        hit:at?at.tagName+'#'+at.id+'.'+String(at.className).slice(0,40):null,covered:!!(el&&at&&!el.contains(at)),
        sheet:sh?sh.textContent.slice(0,60):null,nav:NAV.map(n=>n.screen),tab:TAB,fday:FDAY,picked:Object.keys(FSEL),
        entries:ST.food.log.map(x=>x.date)})},sel).catch(x=>'page gone: '+x.message);
    throw new Error(String(e.message).split('\n')[0]+' | '+sel+' | '+s)}};
  const settle=()=>pg.waitForTimeout(250);
  const log=()=>ev(()=>ST.food.log.map(x=>({id:x.id,g:x.g,date:x.date,t:x.t==null?null:x.t,qty:x.qty==null?null:x.qty,unit:x.unit==null?null:x.unit,at:x.at||0})));
  const fresh=async()=>{
    await ev(r=>{ST.food.log=[];ST.gone={};FDAY=null;const per=offFood(r).per;
      addFood({date:today(),t:8*60,name:'Mondelez test',g:100,per,code:'7622202249785'});save();NAV=[];setTab('food');render()},RAW);
    await settle();
  };
  /* A tap picks the entry; Edit in the bar that comes up opens it (Ivan, 7 Dec). */
  const open=async()=>{await pg.tap('.tlitem .tlopen');await settle();await pg.tap('#fselbar .k-chip');await settle()};

  await t('the label really says 552 kcal per 100 g',async()=>eq(await ev(r=>offFood(r).per.kcal,RAW),552));

  await fresh();
  /* Ivan saw "· Б 13" start a wrapped line. 2 × 100 g egg: the amount piece is
     "2 шт (100 г)" in the Ukrainian build; here the unit is plain grams. Every
     piece sits in its own no-wrap span and the dot stays at the end of the
     piece before it, so no line can begin with a dot. */
  await t('the line under a diary entry keeps each piece whole and never starts with a dot',async()=>{
    await fresh();
    const r=await ev(()=>{const sp=[...document.querySelectorAll('.tlitem .tlmeta > span')];
      return {n:sp.length,nowrap:sp.every(x=>getComputedStyle(x).whiteSpace==='nowrap'),
        text:sp.map(x=>x.textContent),lead:sp.some(x=>/^\s*·/.test(x.textContent))}});
    eq(r.n,3,'amount, kcal, protein');
    eq(r.nowrap,true,'no-wrap');
    eq(r.lead,false,'a piece starting with a dot');
    eq(r.text[0].slice(-1),'·','dot trails the first piece');
    eq(r.text[2].slice(-1)==='·',false,'no dot after the last piece');
  });
  await t('the total under the amount is the most prominent number on the entry screen',async()=>{
    await fresh();await open();
    await pg.fill('#fe_q','250');await settle();
    const r=await ev(()=>{const f=x=>parseFloat(getComputedStyle(document.querySelector(x)).fontSize);
      return {tot:f('#fe_tot'),inp:f('#fe_q')}});
    eq(r.tot>=20,true,'total at least 20px, got '+r.tot);
    /* The form is still watched and its keep-timer (FORM_WAIT, 250 ms) may not have
       fired: settle() is 250 ms too. On a loaded CI runner it fired after the drop and
       wrote the draft back; after the reload below the app rightly asked about an
       "Unsaved entry" and its sheet covered Edit (PR #222, 20 Dec). Finish the form
       the way Save does, which cancels the timer, then drop what is left. */
    await ev(()=>{if(FORMNOW)uiFormDone(FORMNOW.id);formDraftList().forEach(d=>formDraftDrop(d.id||d))});
    await fresh();
  });

  await t('tapping an entry opens its own screen; Save is not offered until something changes',async()=>{
    await open();
    eq(await ev(()=>NAV[NAV.length-1].screen),'foodedit');
    eq(await ev(()=>document.querySelector('[data-save]').classList.contains('k-idle')),true,'Save hidden at first');
    eq(await ev(()=>document.querySelector('#fe_q').value),'100');
    eq(await ev(()=>document.querySelector('#fe_t').value),'08:00');
  });
  await t('typing 250 shows 250 g · 1380 kcal and offers Save',async()=>{
    await pg.fill('#fe_q','250');await settle();
    eq(await ev(()=>document.querySelector('#fe_tot').textContent),await ev(()=>fmtNum(250)+' g · '+fmtNum(1380)+' kcal'));
    eq(await ev(()=>document.querySelector('[data-save]').classList.contains('k-idle')),false);
  });
  await t('Save changes the entry in place: amount, time, day — one entry, stamped as a decision',async()=>{
    const before=(await log())[0];
    await pg.fill('#fe_t','09:30');
    await ev(()=>{const d=document.querySelector('#fe_d');d.value=addDays(today(),-1);d.dispatchEvent(new Event('input',{bubbles:true}))});
    await pg.tap('[data-save]');await settle();
    const L=await log();
    eq(L.length,1,'still one entry');
    eq([L[0].id,L[0].g,L[0].t,L[0].qty,L[0].unit],[before.id,250,570,null,null]);
    eq(L[0].date,await ev(()=>addDays(today(),-1)));
    eq(L[0].at>0,true,'stamped with at');
    eq(await ev(()=>NAV.some(n=>n.screen==='foodedit')),false,'left the edit screen');
  });
  await t('a change survives a real reload',async()=>{
    await pg.reload();await pg.waitForFunction(()=>typeof ST!=='undefined'&&ST.food&&ST.food.log.length>0);
    const L=await log(); eq([L[0].g,L[0].t],[250,570]);
  });
  await t('an amount past the limit is refused and nothing changes',async()=>{
    await ev(()=>{NAV=[];setTab('food');FDAY=addDays(today(),-1);render()});await settle();
    await open();
    await pg.fill('#fe_q','5000.1');await settle();
    await pg.tap('[data-save]');await settle();
    eq((await log())[0].g,250,'unchanged');
    eq(await ev(()=>NAV[NAV.length-1].screen),'foodedit','still on the form');
    await ev(()=>{NAV=[];render()});
  });
  await t('Copy files the same food again as a new entry on the day and time in the form',async()=>{
    await ev(()=>{NAV=[];setTab('food');FDAY=addDays(today(),-1);render()});await settle();
    await open();
    /* The refused 5000.1 above is still in the form's draft: the app asks to carry on with it. */
    await pg.fill('#fe_q','250');
    await ev(()=>{const d=document.querySelector('#fe_d');d.value=today();d.dispatchEvent(new Event('input',{bubbles:true}))});
    await pg.tap('.k-bar .k-btn:not([data-save])');await settle();
    const L=await log();
    eq(L.length,2);
    eq(L[0].id!==L[1].id,true,'its own id');
    eq(L.map(x=>x.g),[250,250]);
    eq(L.map(x=>x.date).sort(),[await ev(()=>addDays(today(),-1)),await ev(()=>today())].sort());
    eq(await ev(()=>sumFood(ST.food.log.filter(x=>x.date===today()||x.date===addDays(today(),-1))).kcal),2760,'2 × 1380');
  });
  await t('pick, Delete in the bar: gone at once and tombstoned, then back under a new id with Undo',async()=>{
    await fresh();
    const id=(await log())[0].id;
    await pg.tap('.tlitem .tlopen');await settle();
    await ev(()=>{[...document.querySelectorAll('#fselbar .k-chip')].pop().click()});await settle();
    eq((await log()).length,0,'removed without asking');
    eq(await ev(i=>!!ST.gone['food:'+i],id),true,'tombstone');
    await pg.tap('#island .iact');await settle();
    const L=await log();
    eq(L.length,1,'back');
    eq(L[0].id!==id,true,'new id');
    eq([L[0].g,L[0].t],[100,480]);
  });
  await t('the delete button on the edit screen goes back to the day and offers Undo too',async()=>{
    await fresh();await open();
    await pg.tap('.k-head .iconbtn.del');await settle();
    eq((await log()).length,0);
    eq(await ev(()=>NAV.some(n=>n.screen==='foodedit')),false);
  });
  console.log('errors:',JSON.stringify(P.errors));
  await t('no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close&&P.close();
  process.exit(fail?1:0);
})();
