/* OVERHUMAN — the check-in is where the person enters figures (Ivan, 22 Dec)

   Ivan: «є чек-ін, от кнопочка, що вона робить?… Просто дає якусь
   інформацію і нічого. Чек-ін — це щось, куди ти вводиш дані, чи не так?» On an account with little data
   the tile said "due" for ever: the analysis behind it had nothing to say, so nothing on it could be answered.

   Now: weight, tape and photos, each with its own dates. Dates here are counted by hand on the calendar of
   December 2026 (the 5th is a Saturday; the measuring day in these cases is Saturday, one week apart):
     weight   last 1 Dec, +4 days          → 5 Dec, due today; last 3 Dec → 7 Dec
     tape     last Sat 28 Nov, +7−3 = 2 Dec, next Saturday → 5 Dec, due today
     photos   last Tue 1 Dec, +4 = 5 Dec, a Saturday → 5 Dec; put off on the 5th: +4 = 9 Dec → Sat 12 Dec

   Boots through test/probe.js. */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
const PAGE={viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true};
const CLOCK='2026-12-05T14:00:00+01:00';
const HOME="closeSheet();TAB='health';NAV=[];render();";
/* tape, photos and weight all due today */
const DUE="ST.settings.msDay=5;ST.settings.msEvery=1;ST.profile.bw=[{date:'2026-12-01',kg:82.9}];ST.profile.ms=[{date:'2026-11-28',waist:85}];ST.profile.bp=[{date:'2026-12-01',poses:['front']}];ST.settings.ckSkipW='';ST.settings.ckSkipM='';ST.settings.ckSkipP='';";

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clock:CLOCK,page:PAGE})}catch(e){P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page;
  const tile=()=>pg.evaluate(()=>{const b=document.querySelector('#hdaystrip [data-k="checkin"]');return b&&{due:/due/i.test(b.getAttribute('aria-label')||''),text:b.innerText}});
  const items=()=>pg.evaluate(()=>ckItems().map(x=>[x.k,x.next,x.due,x.done,x.skipped]));
  must(await pg.evaluate(()=>today())==='2026-12-05','the clock is not on 5 December');

  await t('the three are due on their own dates, each counted from its own last entry',async()=>{
    await pg.evaluate(DUE+HOME);
    is(await items(),[['weight','2026-12-05',true,false,false],['tape','2026-12-05',true,false,false],['photo','2026-12-05',true,false,false]]);
    await pg.evaluate("ST.profile.bw=[{date:'2026-12-03',kg:82.9}];ST.profile.bp=[{date:'2026-12-05',poses:['front']}];"+HOME);
    is(await items(),[['weight','2026-12-07',false,false,false],['tape','2026-12-05',true,false,false],['photo','2026-12-12',false,true,false]],'photos taken must not count as the tape');
    ok(/^.*Tape$/m.test((await tile()).text),'the tile names what is due: '+(await tile()).text);
  });

  await t('the shortcut ticks only when every visible check-in item was entered today',async()=>{
    const badge=()=>pg.locator('#hdaystrip [data-k="checkin"] .ht-ok').count();
    await pg.evaluate(DUE+"ST.profile.bw[0].date=today();ST.settings.ckSkipM=today();ST.settings.ckSkipP=today();"+HOME);
    is(await badge(),0,'weight alone with both other items deferred');
    await pg.evaluate("ST.profile.ms[0].date=today();"+HOME);
    is(await badge(),0,'weight and tape');
    await pg.evaluate("ST.profile.bp[0].date=today();"+HOME);
    is(await badge(),1,'all three logged');
  });

  await t('the tile names what is due, goes quiet when nothing is, and opens the check-in',async()=>{
    await pg.evaluate(DUE+HOME);
    ok(/Weight, tape, pics/.test((await tile()).text),(await tile()).text);
    const w=await pg.evaluate(()=>{const e=document.querySelector('#hdaystrip [data-k="checkin"] .ht-sub');return[e.scrollWidth,e.clientWidth]});
    ok(w[0]<=w[1],'the line is cut off: '+w);
    await pg.evaluate("ST.profile.bw=[{date:'2026-12-03',kg:82.9}];ST.settings.ckSkipM=today();ST.settings.ckSkipP=today();"+HOME);
    const q=await tile();
    ok(/Next 7 Dec/.test(q.text)&&!q.due,'not quiet: '+JSON.stringify(q));
    is(await pg.evaluate(()=>msIsDue()),false,'the badge still asks for a round that was put off');
    await pg.evaluate(()=>document.querySelector('#hdaystrip [data-k="checkin"]').click());
    is(await pg.evaluate(()=>NAV[NAV.length-1].screen),'checkin');
  });

  await t('weight typed and logged lands in the weigh-ins; skip, tape and photo go to their own flows; then it is done',async()=>{
    await pg.evaluate(DUE+HOME+"go('checkin')");
    await pg.fill('#ck_w','82,3');
    await pg.click('[data-ck="weight"] .btn.primary');
    is(await pg.evaluate(()=>[ST.profile.bw[0].date,ST.profile.bw[0].kg]),['2026-12-05',82.3]);
    ok(/Logged: 82[.]3 kg/.test(await pg.innerText('[data-ck="weight"]')),await pg.innerText('[data-ck="weight"]'));
    await pg.click('[data-ck="tape"] .k-btn.primary');
    await pg.fill('#ms_waist','84');
    await pg.evaluate(()=>msSave());
    is(await pg.evaluate(()=>[NAV.map(x=>x.screen),!!SHEET,ST.profile.ms.find(x=>x.date===today()).waist]),[['checkin'],false,84],'saving the tape must come back to the check-in');
    await pg.click('[data-ck="photo"] .k-btn.primary');
    is(await pg.evaluate(()=>NAV.map(x=>x.screen)),['checkin','bpCam']);
    await pg.evaluate(()=>navBack());
    await pg.click('[data-ck="photo"] .k-btn.ghost');
    is(await pg.evaluate(()=>[ST.settings.ckSkipP,photoDue()]),['2026-12-05','2026-12-12'],'the skip lasts until the next due date');
    await pg.click('.ck-end .k-btn');
    const d=await pg.innerText('.k-screen');
    ok(/Check-in done/.test(d)&&/Next: weight, 9 December/.test(d),d);
    ok(/82[.]3 kg/.test(d)&&/1 place\b/.test(d)&&/Skipped/.test(d),d);
    await pg.evaluate(()=>[...document.querySelectorAll('.k-bar .k-btn')].pop().click());
    is(await pg.evaluate(()=>[NAV.length,TAB]),[0,'health']);
  });

  await t('something still due is not called done',async()=>{
    await pg.evaluate(DUE+"ST.settings.ckSkipM=today();"+HOME+"go('checkin')");
    await pg.click('.ck-end .k-btn');
    const d=await pg.innerText('.k-screen');
    ok(!/Check-in done/.test(d)&&/Still due: weight, pics/.test(d),d);
  });

  await t('nothing entered and nothing put off: Done simply closes, and marks nothing',async()=>{
    await pg.evaluate(DUE+HOME+"go('checkin')");
    await pg.click('.ck-end .k-btn');
    is(await pg.evaluate(()=>[NAV.length,ckItems().every(x=>x.due)]),[0,true]);
  });

  /* Ivan, 22 Dec: «Дивна кнопка… не зрозуміло що ця кнопка робить. Я натиснув її, воно щось зробило а я навіть нічого
     не заповнив. Жодної реакції», and on his recording the pinned button trembled while the page scrolled. */
  await t('the last button says what it will do, answers a tap with nothing entered, and moves with the page',async()=>{
    await pg.evaluate(DUE+HOME+"go('checkin')");
    const end=()=>pg.evaluate(()=>{const b=document.querySelector('.ck-end .k-btn'),r=b.getBoundingClientRect();return{t:b.innerText,mid:Math.round(r.left+r.width/2),y:Math.round(r.top+scrollY),bar:document.querySelectorAll('.k-bar').length,n:document.querySelector('.ck-prt b').innerText}});
    const a=await end();
    is([a.t,a.mid,a.bar,a.n],['Do it later',195,0,'0 of 3']);
    await pg.evaluate(()=>scrollBy(0,90));
    is((await end()).y,a.y,'it slides over the page');
    await pg.click('.ck-end .k-btn');
    ok(/Nothing was saved/.test(await pg.innerText('#island')),'no word after the tap');
    await pg.evaluate("go('checkin')");
    await pg.fill('#ck_w','82');
    is((await end()).t,'Finish check-in','a typed weight is something entered');
    await pg.click('[data-ck="weight"] .btn.primary');
    const b=await end();
    is([b.t,b.n],['Finish check-in','1 of 3']);
  });

  await t('a weight typed and not logged is logged by Done, not lost',async()=>{
    await pg.evaluate(DUE+HOME+"go('checkin')");
    await pg.fill('#ck_w','81.7');
    await pg.click('.ck-end .k-btn');
    is(await pg.evaluate(()=>[ST.profile.bw[0].date,ST.profile.bw[0].kg]),['2026-12-05',81.7]);
  });

  await t('Undo after a skip asks again',async()=>{
    await pg.evaluate(DUE+HOME+"go('checkin')");
    await pg.click('[data-ck="weight"] .k-btn.ghost');
    is(await pg.evaluate(()=>[ST.settings.ckSkipW,ckItems()[0].next]),['2026-12-05','2026-12-09']);
    await pg.evaluate(()=>document.querySelector('#island .iact').click());
    is(await pg.evaluate(()=>[ST.settings.ckSkipW,ckItems()[0].due]),['',true]);
  });

  await t('a block hidden on Health is not asked about',async()=>{
    await pg.evaluate(DUE+"cardSet('bp',false);"+HOME);
    is((await items()).map(x=>x[0]),['weight','tape']);
    await pg.evaluate("cardSet('bp',true);"+HOME);
  });

  await t('an order saved with the old Measurements tile in it keeps every other place',async()=>{
    await pg.evaluate("ST.settings.todayOrder=['meals','measure','checkin','workout','weight','cycle','sore','pain','sleep','photos'];save();"+HOME);
    const k=await pg.evaluate(()=>[...document.querySelectorAll('#hdaystrip .ht-tile')].map(x=>x.dataset.k));
    is(k.slice(0,4),['meals','checkin','workout','weight']);
    ok(k.indexOf('measure')<0,'the tile is still drawn');
  });

  await t('a skip on one phone reaches the other, and a later answer there wins',async()=>{
    const r=await pg.evaluate(D=>{
      (0,eval)(D);
      CL().rev=1; syncBaseReset();
      const other=JSON.parse(JSON.stringify(ST));                       // the account's copy: nothing put off
      ckSkipSet('weight',today());
      const out=syncByTime(syncMerge(JSON.parse(JSON.stringify(ST)),other,0),ST,other);
      const later=JSON.parse(JSON.stringify(out)); later.settings.ckSkipW='';
      later.stamps['settings.ckSkipW']=out.stamps['settings.ckSkipW']+1000;   // taken back on the other phone a second later
      const back=syncByTime(syncMerge(JSON.parse(JSON.stringify(ST)),later,0),ST,later);
      CL().rev=null;
      return[out.settings.ckSkipW,back.settings.ckSkipW];
    },DUE);
    is(r,['2026-12-05','']);
  });

  await t('Back from the check-in returns to Health, and a notification to measure opens it',async()=>{
    await pg.evaluate(HOME+"openTarget('measure')");
    is(await pg.evaluate(()=>[TAB,NAV.map(x=>x.screen),!!SHEET]),['health',['checkin'],false]);
    await pg.evaluate(()=>navBack());
    is(await pg.evaluate(()=>[TAB,NAV.length]),['health',0]);
  });
  await t('the card «Time to measure» leads to the check-in, Back returns to Health, and every other way in still opens the tape',async()=>{
    await pg.evaluate(DUE+HOME);
    await pg.click('.bdue button');
    is(await pg.evaluate(()=>[TAB,NAV.map(x=>x.screen),!!SHEET]),['health',['checkin'],false]);
    await pg.click('[data-ck="tape"] .k-btn.primary');
    ok(await pg.isVisible('#scrim #ms_waist'),'the check-in did not open the tape');
    await pg.evaluate(()=>{closeSheet();navBack()});
    is(await pg.evaluate(()=>[TAB,NAV.length]),['health',0]);
    await pg.evaluate("NAV=[{screen:'body'}];render()");
    await pg.locator('#view button[onclick="msSheet()"]').last().click();
    ok(await pg.isVisible('#scrim #ms_waist'),'New measurements on Body did not open the tape');
    await pg.evaluate("closeSheet();NAV=[];render()");
  });
  is(P.errors||[],[],'page errors');
  await P.close();

  /* ---------- an account with never enough data for an analysis ---------- */
  P=await boot({lang:'en',seed:'lifter',clock:CLOCK,page:PAGE});
  await t('never enough data: the tile is not due for ever and there is always something to do',async()=>{
    const p=P.page;
    await p.evaluate("ST.profile.bw=[];ST.profile.ms=[];ST.profile.bp=[];ST.food.log=[];ST.food.lastCheckIn=null;ST.food.goals=null;"+HOME);
    must(await p.evaluate(()=>checkIn()===null&&checkInDue()),'the old analysis is not in the state of that account');
    await p.evaluate(()=>document.querySelector('#hdaystrip [data-k="checkin"]').click());
    ok(await p.isVisible('#ck_w'),'no field to type a weight in');
    ok(await p.isVisible('[data-ck="tape"] .k-btn')&&await p.isVisible('[data-ck="photo"] .k-btn'),'no tape or camera');
    await p.fill('#ck_w','61.4');
    await p.click('[data-ck="weight"] .btn.primary');
    await p.evaluate(()=>['tape','photo'].forEach(k=>{if(ckItems().find(x=>x.k===k).due)ckSkip(k)}));
    await p.evaluate(HOME);
    const q=await p.evaluate(()=>{const b=document.querySelector('#hdaystrip [data-k="checkin"]');return[b.innerText,ckTile().due]});
    ok(!q[1]&&/Next/.test(q[0]),'still due after everything was answered: '+q);
    /* the row under "done": no food logged, so it leads to the week, not to an analysis that cannot say anything */
    await p.evaluate("go('checkin',{done:1})");
    ok(/The week in full/.test(await p.innerText('.k-screen')),await p.innerText('.k-screen'));
  });
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
