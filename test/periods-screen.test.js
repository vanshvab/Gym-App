/* OVERHUMAN — the comparison of two periods, as a person walks it (Ivan, 25 Dec, of the picture: «Супер», «Дуже
   кайфово»): the way in from Statistics, the two cards, the switch, the choice, own dates, the swap, too little data.
   The data is test/periods-seed.js. Expected figures are counted from it by hand:
     food, autumn 2026 against 2025: the days that are not a multiple of three, five steps round 2480 and 2610 kcal,
       so 2480 and 2610, −5 % (2480 / 2610 = 0.950); protein 148 and 112, +32 % (1.321).
     pulse: 54 and 59 with −1, 0, +1 by turns: 54 and 59, −5.

     node test/periods-screen.test.js                                                                     */
const {boot,must}=require('./probe.js'), S=require('./periods-seed.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-07T14:00:00+01:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('FAIL playwright is not installed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), wait=()=>P.settled();
  const run=async js=>{await ev(j=>{(0,eval)(j);render()},js);await wait()};
  const tap=async sel=>{must(await pg.$(sel),'nothing at '+sel);await P.tap(sel)};
  const cell=(a,r)=>ev(([a,r])=>{const x=document.querySelector('.pp-area[data-a="'+a+'"] tr[data-r="'+r+'"]');return x?[...x.querySelectorAll('td')].map(c=>c.textContent):null},[a,r]);
  const nav=()=>ev(()=>NAV.map(x=>x.screen)), pair=()=>ev(()=>{const p=ppPair();return[p.a.id,p.b.id]});
  await run(S.FILL+';'+S.CLEAR);

  await t('one row in Statistics opens it, and Back returns there',async()=>{
    await run("TAB='prog';NAV=[];viewSet('stats.scope','gym')");
    is(await ev(()=>document.querySelectorAll('#view [onclick^="periodsOpen"]').length),1,'rows');
    await tap('#view [onclick^="periodsOpen"]');is(await nav(),['periods']);is(await pair(),['s:2026-09','s:2025-09']);
    await tap('.k-back');is(await nav(),[]);
  });
  await t('the figures on the page are the ones counted by hand, and the change is of the two figures shown',async()=>{
    await run("NAV=[{screen:'periods',params:{}}]");
    is(await cell('food','kcal'),['2,480','2,610','−5%']);is(await cell('food','prot'),['148','112','+32%']);is(await cell('body','rhr'),['54','59','−5']);
  });
  await t('no change is coloured: less weight and fewer calories read as every other figure',async()=>{
    const c=await ev(()=>[...new Set([...document.querySelectorAll('.pp-t td:last-child b')].map(b=>getComputedStyle(b).color))]);is(c.length,1,c.join(' '));
    is(c[0],await ev(()=>getComputedStyle(document.querySelector('.pp-t tbody th b')).color));
  });
  await t('the switch changes the line and nothing else moves; a finger reads a week in the place of the unit',async()=>{
    const y=()=>ev(()=>[document.querySelector('.pp-ch').offsetHeight,document.querySelector('.pp-area').offsetTop]), y0=await y();
    await tap('#seg-periods button[data-v="run"]');is(await ev(()=>document.querySelector('.pp-hd h3').textContent),'Running by week');is(await y(),y0);
    const b=await (await pg.$('.pp-svg')).boundingBox();await pg.touchscreen.tap(b.x+b.width-6,b.y+80);
    const l=await ev(()=>duoData(ppPair()).charts.find(c=>c.k==='run')), f=v=>String(Math.round(v*10)/10);
    is(await ev(()=>document.querySelector('.pp-read').textContent),'wk 13: '+f(l.a[12])+' and '+f(l.b[12]));is(await y(),y0,'reading moved the page');
  });
  await t('October chosen on the first card: the second becomes October a year earlier, on 31 days each',async()=>{
    await tap('#pp_a');await tap('#seg-periodkind button[data-v="m"]');await tap('.k-row[onclick*="m:2026-10"]');
    is(await nav(),['periods']);is(await pair(),['m:2026-10','m:2025-10']);
  });
  await t('September chosen on the second: both are the first 30 days, and the page says so',async()=>{
    await tap('#pp_b');await tap('.k-row[onclick*="m:2026-09"]');is(await pair(),['m:2026-10','m:2026-09']);
    is(await ev(()=>document.querySelector('.pp-note').textContent),'The periods differ in length, so only the start of each is compared: 30 days.');
    ok(/1 Oct – 30 Oct/.test(await ev(()=>document.querySelector('#pp_a').textContent)),'the card names days that were not compared');
  });
  await t('the dots swap the two',async()=>{
    await tap('.k-headr .iconbtn');await tap('#scrim [onclick="periodsSwap()"]');is(await pair(),['m:2026-09','m:2026-10']);is(await ev(()=>!!SHEET),false);
  });
  await t('own dates: Compare shows after a change, fewer than seven days are not taken, seven are',async()=>{
    await tap('#pp_a');await tap('#seg-periodkind button[data-v="d"]');
    const save='[onclick^="periodsSave"]', shown=()=>ev(s=>getComputedStyle(document.querySelector(s)).display!=='none'&&!document.querySelector(s).classList.contains('k-idle'),save);
    is(await shown(),false,'before a change');
    await pg.fill('#pp_from','2026-10-05');await pg.fill('#pp_to','2026-10-10');is(await shown(),true,'after a change');
    await tap(save);is(await nav(),['periods','periodPick'],'six days were taken');
    await pg.fill('#pp_to','2026-10-11');await tap(save);is(await nav(),['periods']);is(await pair(),['d:2026-10-05:2026-10-11','d:2025-10-05:2025-10-11']);
  });
  await t('dates being typed survive a reload of the drawing',async()=>{
    await tap('#pp_a');await pg.fill('#pp_from','2026-10-01');await ev(()=>{document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('pagehide'));render()});await wait();
    is(await ev(()=>document.querySelector('#pp_from').value),'2026-10-01');await tap('.k-back');
  });
  await t('too little on one side: no table, one plain line a kind with its counts',async()=>{
    await run(S.PDS_UNDO+';'+S.CLEAR+"NAV=[{screen:'periods',params:{}}]");
    is(await ev(()=>[document.querySelectorAll('.pp-area,.pp-ch,.pp-tot').length,document.querySelector('.pp-no h3').textContent]),[0,'Not enough data to compare']);
    ok(/At least 3 are needed in each period\./.test(await ev(()=>document.querySelector('.pp-miss').textContent)),'nothing says what is missing');
  });
  await t('six days into a period: the day the comparison comes is named',async()=>{
    await run("viewSet('periods.a','d:2026-12-02:2026-12-12');viewSet('periods.b','')");
    const s=await ev(()=>document.querySelector('.pp-no').textContent);await run(S.CLEAR);
    ok(/at least 7 days\. It appears on 8 December/.test(s),s);
  });
  await t('a person with no records has no tile for it',async()=>{
    is(await ev(()=>{const w=JSON.stringify(ST);ST.sessions=[];ST.activities=[];ST.profile.bw=[];ST.food.log=[];ST.daily={};save();const h=[progStrip('gym'),progStrip('all')].map(x=>/data-pg="duo"/.test(x)).join();ST=JSON.parse(w);save();return h}),'false,false');
  });
  await t('nothing broke on the page',async()=>is(P.errors,[]));
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.stack);process.exit(1)});
